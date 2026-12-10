// Charge d'entraînement (SCIENCE §1–2) : sRPE, TRIMP, rTSS approché, chaîne de repli, PMC, monotonie.
// Unité commune du PMC : l'UA sRPE. On n'additionne JAMAIS UA et TRIMP.

import type { ScienceParams } from "./params";
import { DEFAULT_SCIENCE_PARAMS } from "./params";
import { addDays, linearFit, mean, sdPop, type LinearFit } from "./stats";

// ── sRPE ───────────────────────────────────────────────────────────────────
/** sRPE (UA) = RPE (CR-10) × durée de séance en minutes (durée totale, D42/O4). */
export function srpe(rpe: number | null | undefined, durationS: number): number | null {
  if (rpe === null || rpe === undefined || !(durationS > 0)) return null;
  return Math.round(rpe * (durationS / 60));
}

// ── TRIMP de Banister intégré à l'échantillon ──────────────────────────────
export type TrimpResult = { value: number; coverage: number } | { value: null; coverage: number; reason: string };

export function trimp(
  timeS: number[],
  hr: (number | null)[],
  hrRest: number,
  p: ScienceParams = DEFAULT_SCIENCE_PARAMS,
): TrimpResult {
  const { a, b, hrValidMin, hrValidMax, maxGapS, minCoverage } = p.trimp;
  const hrMax = p.athlete.hrMax;
  const n = Math.min(timeS.length, hr.length);
  if (n < 2) return { value: null, coverage: 0, reason: "pas de flux FC" };
  const total = timeS[n - 1] - timeS[0];
  if (!(total > 0)) return { value: null, coverage: 0, reason: "durée nulle" };
  const valid = (h: number | null): h is number => h !== null && h >= hrValidMin && h <= hrValidMax;
  const weight = (h: number) => {
    const x = Math.min(1, Math.max(0, (h - hrRest) / (hrMax - hrRest)));
    return x * a * Math.exp(b * x);
  };
  let sum = 0;
  let covered = 0;
  for (let i = 1; i < n; i++) {
    const dt = timeS[i] - timeS[i - 1];
    if (!(dt > 0)) continue;
    const h0 = hr[i - 1];
    const h1 = hr[i];
    if (valid(h0) && valid(h1)) {
      if (dt > maxGapS) continue; // trou trop long : le segment ne compte pas
      sum += (dt / 60) * ((weight(h0) + weight(h1)) / 2);
      covered += dt;
    }
  }
  const coverage = covered / total;
  if (coverage < minCoverage) {
    return { value: null, coverage, reason: `FC présente sur ${Math.round(coverage * 100)} % de la séance` };
  }
  return { value: Math.round(sum * 10) / 10, coverage };
}

// ── rTSS approché (convention, base d'imputation seulement) ───────────────
/** rTSS ≈ durée[h] × IF² × 100, IF = vitesse / vitesse seuil. Jamais présenté comme le TSS TrainingPeaks. */
export function rtssApprox(distanceM: number, movingS: number, p: ScienceParams = DEFAULT_SCIENCE_PARAMS): number | null {
  if (!(distanceM > 0) || !(movingS > 0)) return null;
  const v = distanceM / movingS;
  const vt = 1000 / p.athlete.thresholdPaceSPerKm;
  const IF = v / vt;
  return Math.round((movingS / 3600) * IF * IF * 100 * 10) / 10;
}

// ── Chaîne de repli ────────────────────────────────────────────────────────
export type LoadSource = "srpe" | "trimp_imputed" | "pace_imputed" | "default";

export interface SessionForLoad {
  date: string;
  /** Durée de séance (elapsed) en s. */
  durationS: number;
  movingS?: number | null;
  distanceM?: number | null;
  rpe?: number | null;
  trimp?: number | null;
  /** Type de séance (prévu, ou sport) pour la RPE par défaut. */
  kind?: string | null;
}

export interface LoadCalibration {
  trimpToSrpe: LinearFit | null;
  rtssToSrpe: LinearFit | null;
}

/** Régressions personnelles ajustées sur les séances qui ont une sRPE saisie (≥ minPairs). */
export function calibrateLoad(sessions: SessionForLoad[], p: ScienceParams = DEFAULT_SCIENCE_PARAMS): LoadCalibration {
  const withRpe = sessions.filter((s) => s.rpe != null && s.durationS > 0);
  const trimpPairs = withRpe
    .filter((s) => s.trimp != null)
    .map((s) => ({ x: s.trimp!, y: srpe(s.rpe, s.durationS)! }));
  const rtssPairs = withRpe
    .map((s) => ({ x: rtssApprox(s.distanceM ?? 0, s.movingS ?? s.durationS, p), y: srpe(s.rpe, s.durationS)! }))
    .filter((q): q is { x: number; y: number } => q.x !== null);
  const fit = (pts: { x: number; y: number }[]) => {
    const f = linearFit(pts, p.imputation.minPairs);
    return f && f.slope > 0 ? f : null;
  };
  return { trimpToSrpe: fit(trimpPairs), rtssToSrpe: fit(rtssPairs) };
}

export interface SessionLoad {
  load: number;
  source: LoadSource;
}

export function sessionLoad(
  s: SessionForLoad,
  cal: LoadCalibration,
  p: ScienceParams = DEFAULT_SCIENCE_PARAMS,
): SessionLoad {
  const direct = srpe(s.rpe, s.durationS);
  if (direct !== null) return { load: direct, source: "srpe" };
  if (s.trimp != null && cal.trimpToSrpe) {
    return { load: Math.max(0, Math.round(cal.trimpToSrpe.slope * s.trimp + cal.trimpToSrpe.intercept)), source: "trimp_imputed" };
  }
  const r = rtssApprox(s.distanceM ?? 0, s.movingS ?? s.durationS, p);
  if (r !== null && cal.rtssToSrpe) {
    return { load: Math.max(0, Math.round(cal.rtssToSrpe.slope * r + cal.rtssToSrpe.intercept)), source: "pace_imputed" };
  }
  const rpe = (s.kind ? p.srpe.defaultRpeByType[s.kind] : undefined) ?? p.srpe.defaultRpe;
  return { load: Math.round(rpe * (s.durationS / 60)), source: "default" };
}

export interface DailyLoad {
  date: string;
  load: number;
  /** Part de la charge du jour qui n'est pas une sRPE saisie (0–1). */
  imputedShare: number;
  sessions: number;
}

/** Série quotidienne continue de `from` à `to` (repos = 0). */
export function dailyLoads(
  sessions: SessionForLoad[],
  from: string,
  to: string,
  p: ScienceParams = DEFAULT_SCIENCE_PARAMS,
): DailyLoad[] {
  const cal = calibrateLoad(sessions, p);
  const byDay = new Map<string, { load: number; imputed: number; n: number }>();
  for (const s of sessions) {
    if (s.date < from || s.date > to) continue;
    const l = sessionLoad(s, cal, p);
    const d = byDay.get(s.date) ?? { load: 0, imputed: 0, n: 0 };
    d.load += l.load;
    if (l.source !== "srpe") d.imputed += l.load;
    d.n += 1;
    byDay.set(s.date, d);
  }
  const out: DailyLoad[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const v = byDay.get(d);
    out.push({ date: d, load: v?.load ?? 0, imputedShare: v && v.load > 0 ? v.imputed / v.load : 0, sessions: v?.n ?? 0 });
  }
  return out;
}

// ── PMC : CTL / ATL / TSB ──────────────────────────────────────────────────
export interface PmcPoint {
  date: string;
  ctl: number;
  atl: number;
  /** Fraîcheur du matin = CTL(veille) − ATL(veille) (D42/O5). */
  tsb: number;
}

export function pmc(series: { date: string; load: number }[], p: ScienceParams = DEFAULT_SCIENCE_PARAMS): PmcPoint[] {
  const aC = 1 - Math.exp(-1 / p.pmc.ctlDays);
  const aA = 1 - Math.exp(-1 / p.pmc.atlDays);
  let ctl = 0;
  let atl = 0;
  return series.map(({ date, load }) => {
    const tsb = ctl - atl;
    ctl += aC * (load - ctl);
    atl += aA * (load - atl);
    return { date, ctl: round1(ctl), atl: round1(atl), tsb: round1(tsb) };
  });
}

// ── Monotonie et strain de Foster (indicateurs secondaires, sans alerte) ──
export function monotony(last7: number[]): { monotony: number | null; strain: number | null } {
  const m = mean(last7);
  const sd = sdPop(last7);
  if (m === null || sd === null || sd === 0) return { monotony: null, strain: null };
  const mono = m / sd;
  return { monotony: round2(mono), strain: Math.round(last7.reduce((s, x) => s + x, 0) * mono) };
}

/** ACWR (ATL/CTL du même PMC) : descriptif uniquement, jamais d'alerte ni de zone (SCIENCE §2). */
export function acwr(point: PmcPoint): number | null {
  return point.ctl > 0 ? round2(point.atl / point.ctl) : null;
}

const round1 = (x: number) => Math.round(x * 10) / 10;
const round2 = (x: number) => Math.round(x * 100) / 100;
