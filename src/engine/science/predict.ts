// Prédiction marathon (SCIENCE §4) : une FENÊTRE (Riegel, VDOT, Tanda), jamais un chiffre unique.

import type { ScienceParams } from "./params";
import { DEFAULT_SCIENCE_PARAMS } from "./params";
import { addDays } from "./stats";

export const MARATHON_M = 42_195;

/** Riegel : T2 = T1 · (D2/D1)^k. Biais optimiste connu au marathon (Vickers & Vertosick 2016). */
export function riegel(t1S: number, d1M: number, d2M: number, k = DEFAULT_SCIENCE_PARAMS.predict.riegelK): number {
  return t1S * Math.pow(d2M / d1M, k);
}

// ── VDOT (Daniels & Gilbert) ──
/** Coût en O2 (ml/kg/min) à v m/min. */
export function vo2AtVelocity(vMPerMin: number): number {
  return -4.6 + 0.182258 * vMPerMin + 0.000104 * vMPerMin * vMPerMin;
}

/** Fraction de VO2max soutenable pendant t minutes. */
export function sustainableFraction(tMin: number): number {
  return 0.8 + 0.1894393 * Math.exp(-0.012778 * tMin) + 0.2989558 * Math.exp(-0.1932605 * tMin);
}

export function vdotFromRace(distanceM: number, timeS: number): number {
  const tMin = timeS / 60;
  return vo2AtVelocity(distanceM / tMin) / sustainableFraction(tMin);
}

/** Temps (s) équivalent sur `distanceM` pour un VDOT donné (bissection, le VDOT décroît avec t). */
export function raceTimeFromVdot(vdot: number, distanceM: number): number {
  let lo = 60; // s
  let hi = 60 * 60 * 10;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (vdotFromRace(distanceM, mid) > vdot) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Vitesse (m/min) qui coûte `vo2` ml/kg/min (racine positive du polynôme). */
export function velocityAtVo2(vo2: number): number {
  const a = 0.000104;
  const b = 0.182258;
  const c = -4.6 - vo2;
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}

/** Allure (s/km) à une fraction du VDOT. Pourcentages E/T/I [À vérifier] (SCIENCE §5). */
export function paceAtVdotFraction(vdot: number, fraction: number): number {
  return 60_000 / velocityAtVo2(vdot * fraction);
}

// ── Tanda (2011) ──
export interface TandaResult {
  paceSPerKm: number;
  timeS: number;
  inDomain: boolean;
}

/** K = km/semaine moyens sur 8 semaines ; P = allure moyenne d'entraînement (s/km) sur ces 8 semaines. */
export function tanda(K: number, P: number, p: ScienceParams = DEFAULT_SCIENCE_PARAMS): TandaResult {
  const pace = 17.1 + 140.0 * Math.exp(-0.0053 * K) + 0.55 * P;
  const timeS = (MARATHON_M / 1000) * pace;
  const q = p.predict;
  const inDomain =
    K >= q.tandaKMin && K <= q.tandaKMax && P >= q.tandaPMin && P <= q.tandaPMax && timeS >= 167 * 60 && timeS <= 216 * 60;
  return { paceSPerKm: pace, timeS, inDomain };
}

export interface RunSummary {
  date: string;
  distanceM: number;
  movingS: number;
}

/** K et P sur les `weeks` semaines finissant à `endDate` inclus. Marche exclue (D28). P pondéré par la distance (O9). */
export function tandaInputs(runs: RunSummary[], endDate: string, p: ScienceParams = DEFAULT_SCIENCE_PARAMS) {
  const weeks = p.predict.windowWeeks;
  const from = addDays(endDate, -(weeks * 7 - 1));
  const rs = runs.filter(
    (r) => r.date >= from && r.date <= endDate && r.distanceM > 0 && r.movingS / (r.distanceM / 1000) <= p.load.walkPaceSPerKm,
  );
  const dist = rs.reduce((s, r) => s + r.distanceM, 0);
  const time = rs.reduce((s, r) => s + r.movingS, 0);
  return { K: dist / 1000 / weeks, P: dist > 0 ? time / (dist / 1000) : null, runs: rs.length, from };
}

export interface PredictionWindow {
  optimisticS: number;
  centerS: number | null;
  prudentS: number | null;
  riegelS: number;
  vdot: number;
  vdotMarathonS: number;
  tanda: (TandaResult & { K: number; P: number }) | null;
  /** Écart du centre à l'objectif (s, positif = plus lent que l'objectif). */
  gapToTargetS: number | null;
  notes: string[];
}

export function predictionWindow(
  input: {
    race: { distanceM: number; timeS: number };
    K: number;
    P: number | null;
    longestRunKm: number;
    targetS: number;
  },
  p: ScienceParams = DEFAULT_SCIENCE_PARAMS,
): PredictionWindow {
  const notes: string[] = [];
  const riegelS = riegel(input.race.timeS, input.race.distanceM, MARATHON_M, p.predict.riegelK);
  const vdot = vdotFromRace(input.race.distanceM, input.race.timeS);
  const vdotMarathonS = raceTimeFromVdot(vdot, MARATHON_M);
  const optimisticS = Math.min(riegelS, vdotMarathonS);
  const t = input.P !== null ? { ...tanda(input.K, input.P, p), K: input.K, P: input.P } : null;
  let centerS: number | null = null;
  let prudentS: number | null = null;
  if (t && t.inDomain) {
    centerS = t.timeS;
    prudentS = centerS + p.predict.tandaSePerKmS * (MARATHON_M / 1000);
    if (input.longestRunKm < p.predict.longRunFullConfidenceKm) {
      prudentS += p.predict.shortLongRunExtraS;
      notes.push(`Sortie longue < ${p.predict.longRunFullConfidenceKm} km : borne prudente élargie.`);
    }
  } else if (t) {
    notes.push("Tanda hors de son domaine de validité (volume ou allure) : pas de centre affiché.");
  }
  return {
    optimisticS,
    centerS,
    prudentS,
    riegelS,
    vdot: Math.round(vdot * 10) / 10,
    vdotMarathonS,
    tanda: t,
    gapToTargetS: centerS === null ? null : centerS - input.targetS,
    notes,
  };
}

/** Volume moyen (km/sem, sur la fenêtre de Tanda) qui donnerait `targetS` à allure P constante ; null si hors atteinte. */
export function volumeNeededForTarget(targetS: number, P: number): number | null {
  const pace = targetS / (MARATHON_M / 1000);
  const rest = (pace - 17.1 - 0.55 * P) / 140;
  if (rest <= 0) return null;
  return -Math.log(rest) / 0.0053;
}
