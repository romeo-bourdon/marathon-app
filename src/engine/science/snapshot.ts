// Assemble tout le moteur scientifique pour une date (pur) : charge, PMC, forme, alertes, prédiction, flux.
// C'est ce que lisent l'écran « Données », la carte Forme et le coach IA.

import { isRunningSport } from "@/engine/sport";
import type { ScienceParams } from "./params";
import { DEFAULT_SCIENCE_PARAMS } from "./params";
import { alerts, type Alert, type RedFlag } from "./alerts";
import { dailyLoads, monotony, pmc, trimp, type DailyLoad, type PmcPoint, type SessionForLoad } from "./load";
import { predictionWindow, tandaInputs, volumeNeededForTarget, type PredictionWindow } from "./predict";
import { readiness, type CheckinDay, type Readiness, type WellnessNight } from "./readiness";
import { addDays, mean } from "./stats";
import { decoupling, easyRunCheck, type DecouplingResult, type Stream } from "./stream";

export interface ScienceActivity {
  id: string;
  date: string;
  sport: string;
  distanceM: number;
  movingS: number;
  elapsedS: number | null;
  avgHr: number | null;
  rpe: number | null;
  pain: number | null;
  redFlags: RedFlag[];
  comment: string | null;
  /** Type de la séance prévue liée (ef, seuil…), si liée. */
  plannedType: string | null;
}

export interface ScienceInputs {
  today: string;
  /** Début de l'historique (PROJECT_START, D17). */
  start: string;
  activities: ScienceActivity[];
  checkins: (CheckinDay & { note?: string | null })[];
  nights: WellnessNight[];
  /** Flux par activité (facultatif : sans flux, pas de TRIMP ni découplage). */
  streams?: Record<string, Stream>;
  /** Meilleure référence de course/test récente pour la prédiction. */
  race: { distanceM: number; timeS: number; date: string; name: string } | null;
  targetS: number;
  phase: string | null;
}

export interface ScienceSnapshot {
  today: string;
  readiness: Readiness;
  alerts: Alert[];
  loads: DailyLoad[];
  pmc: PmcPoint[];
  pmcToday: PmcPoint | null;
  /** Part imputée de la charge des 42 derniers jours (0–1). */
  imputedShare42: number;
  monotony: { monotony: number | null; strain: number | null };
  week: { km: number; prevMeanKm: number; longestRun30Km: number };
  prediction: (PredictionWindow & { K: number; P: number | null; longestRunKm: number; volumeForTargetKm: number | null; race: ScienceInputs["race"] }) | null;
  trimpByActivity: Record<string, number | null>;
  easyRuns: { id: string; date: string; cap: number; shareUnder: number; isEasy: boolean }[];
  lastLongRunDecoupling: { id: string; date: string; result: DecouplingResult } | null;
}

const EASY_TYPES = new Set(["recup", "ef", "sortie-longue"]);

export function isCountedRun(a: { sport: string; distanceM: number; movingS: number }, p: ScienceParams): boolean {
  return isRunningSport(a.sport) && a.distanceM > 0 && a.movingS / (a.distanceM / 1000) <= p.load.walkPaceSPerKm;
}

export function scienceSnapshot(inp: ScienceInputs, p: ScienceParams = DEFAULT_SCIENCE_PARAMS): ScienceSnapshot {
  const { today } = inp;
  const acts = inp.activities.filter((a) => a.date >= inp.start && a.date <= today);
  const runs = acts.filter((a) => isCountedRun(a, p));

  // TRIMP (FC de repos = moyenne des 7 jours précédents, sinon valeur par défaut)
  const trimpByActivity: Record<string, number | null> = {};
  for (const a of acts) {
    const s = inp.streams?.[a.id];
    if (!s?.hr) continue;
    const rest = mean(
      inp.nights.filter((n) => n.date < a.date && n.date >= addDays(a.date, -7) && n.restingHr !== null).map((n) => n.restingHr!),
    );
    trimpByActivity[a.id] = trimp(s.timeS, s.hr, rest ?? p.athlete.hrRestDefault, p).value;
  }

  // Charge et PMC
  const sessions: SessionForLoad[] = acts.map((a) => ({
    date: a.date,
    durationS: a.elapsedS && a.elapsedS > 0 ? a.elapsedS : a.movingS,
    movingS: a.movingS,
    distanceM: isRunningSport(a.sport) ? a.distanceM : null,
    rpe: a.rpe,
    trimp: trimpByActivity[a.id] ?? null,
    kind: a.plannedType ?? (isRunningSport(a.sport) ? "ef" : a.sport.toLowerCase()),
  }));
  const loads = dailyLoads(sessions, inp.start, today, p);
  const pmcSeries = pmc(loads, p);
  const last42 = loads.slice(-42);
  const tot42 = last42.reduce((s, d) => s + d.load, 0);
  const imputed42 = last42.reduce((s, d) => s + d.load * d.imputedShare, 0);

  // Forme (aujourd'hui + historique court pour A8)
  const r = readiness(inp.checkins, inp.nights, today, p);
  const lights = Array.from({ length: p.load.prolongedDays }, (_, i) => addDays(today, -(p.load.prolongedDays - 1 - i))).map((d) => {
    const x = d === today ? r : readiness(inp.checkins, inp.nights, d, p);
    return { date: d, light: x.light, painCapped: x.pain.cap !== null };
  });

  const al = alerts(
    {
      today,
      mornings: inp.checkins.map((c) => ({ date: c.date, pain: c.pain })),
      sessions: acts.map((a) => ({ date: a.date, pain: a.pain, redFlags: a.redFlags })),
      runs: runs.map((a) => ({ date: a.date, distanceM: a.distanceM, movingS: a.movingS })),
      lights,
      phase: inp.phase,
    },
    p,
  );

  // Volume
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const ws = addDays(today, -dow);
  const km = (from: string, to: string) => runs.filter((a) => a.date >= from && a.date <= to).reduce((s, a) => s + a.distanceM, 0) / 1000;
  const prev = Array.from({ length: p.load.weeklyLookbackWeeks }, (_, k) => km(addDays(ws, -7 * (k + 1)), addDays(ws, -7 * (k + 1) + 6)));
  const longest30 = Math.max(0, ...runs.filter((a) => a.date >= addDays(today, -30)).map((a) => a.distanceM)) / 1000;

  // Prédiction
  let prediction: ScienceSnapshot["prediction"] = null;
  if (inp.race) {
    const ti = tandaInputs(
      runs.map((a) => ({ date: a.date, distanceM: a.distanceM, movingS: a.movingS })),
      today,
      p,
    );
    const longestRunKm = Math.max(0, ...runs.filter((a) => a.date >= ti.from).map((a) => a.distanceM)) / 1000;
    const w = predictionWindow({ race: inp.race, K: ti.K, P: ti.P, longestRunKm, targetS: inp.targetS }, p);
    prediction = {
      ...w,
      K: Math.round(ti.K * 10) / 10,
      P: ti.P === null ? null : Math.round(ti.P),
      longestRunKm: Math.round(longestRunKm * 10) / 10,
      volumeForTargetKm: ti.P === null ? null : roundOrNull(volumeNeededForTarget(inp.targetS, ti.P)),
      race: inp.race,
    };
  }

  // Flux : footings faciles (14 j) et découplage de la dernière sortie ≥ 60 min
  const easyRuns: ScienceSnapshot["easyRuns"] = [];
  let lastLongRunDecoupling: ScienceSnapshot["lastLongRunDecoupling"] = null;
  for (const a of [...runs].sort((x, y) => y.date.localeCompare(x.date))) {
    const s = inp.streams?.[a.id];
    if (!s) continue;
    if (a.date >= addDays(today, -13) && (a.plannedType === null || EASY_TYPES.has(a.plannedType))) {
      const e = easyRunCheck(s, p);
      if (e) easyRuns.push({ id: a.id, date: a.date, ...e });
    }
    if (!lastLongRunDecoupling && a.movingS >= p.decoupling.minDurationS) {
      lastLongRunDecoupling = { id: a.id, date: a.date, result: decoupling(s, p) };
    }
  }

  return {
    today,
    readiness: r,
    alerts: al,
    loads,
    pmc: pmcSeries,
    pmcToday: pmcSeries.at(-1) ?? null,
    imputedShare42: tot42 > 0 ? Math.round((imputed42 / tot42) * 100) / 100 : 0,
    monotony: monotony(loads.slice(-7).map((d) => d.load)),
    week: { km: Math.round(km(ws, today) * 10) / 10, prevMeanKm: Math.round((mean(prev) ?? 0) * 10) / 10, longestRun30Km: Math.round(longest30 * 10) / 10 },
    prediction,
    trimpByActivity,
    easyRuns,
    lastLongRunDecoupling,
  };
}

function roundOrNull(x: number | null): number | null {
  return x === null ? null : Math.round(x);
}

/** Écart (fraction) entre une distance prévue et la plus longue sortie des 30 derniers jours ; null sans sortie récente. */
export function plannedSpike(plannedKm: number, longestRun30Km: number): number | null {
  return longestRun30Km > 0 ? Math.round((plannedKm / longestRun30Km - 1) * 100) / 100 : null;
}

/** Phrase courte du feu de forme (sans vocabulaire médical, SCIENCE §3). */
export function readinessVerdict(r: Readiness): string {
  if (r.pain.cap === "rouge") return "Douleur élevée ce matin : pas de séance de qualité aujourd'hui.";
  if (r.pain.cap === "orange") return "Douleur pas revenue à ton niveau habituel : allège la prochaine séance.";
  if (r.insufficient) {
    return r.calibration.calibrating
      ? `Calibration en cours (${r.calibration.checkins}/${r.calibration.checkinsNeeded} questionnaires, ${r.calibration.hrvNights}/${r.calibration.hrvNeeded} nuits VFC).`
      : "Pas assez de données aujourd'hui : remplis le questionnaire du matin.";
  }
  if (r.light === "vert") return "Dans ta normale : séance prévue maintenue.";
  if (r.light === "orange") return "Sous ta normale : garde la séance facile ou raccourcis-la.";
  return "Nettement sous ta normale : privilégie récupération ou footing très facile.";
}
