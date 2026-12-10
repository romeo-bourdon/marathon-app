// Analyses sur flux seconde par seconde (SCIENCE §5–6) : zones FC, footing facile, découplage, cadence.
// Toutes ces lectures sont des CONVENTIONS (± 7 à 10 bpm) : afficher l'incertitude.

import type { ScienceParams } from "./params";
import { DEFAULT_SCIENCE_PARAMS } from "./params";
import { mean, sdPop } from "./stats";

export interface Stream {
  timeS: number[];
  hr?: (number | null)[] | null;
  distanceM?: (number | null)[] | null;
  speedMps?: (number | null)[] | null;
  cadence?: (number | null)[] | null;
}

// ── Zones ──
export interface HrZone {
  name: string;
  min: number;
  max: number;
}

/** Zones en % de FC max (bornes en fraction). */
export function zonesPctMax(hrMax: number, bounds = [0.6, 0.7, 0.8, 0.9, 1.0]): HrZone[] {
  return bounds.slice(0, -1).map((lo, i) => ({
    name: `Z${i + 1}`,
    min: Math.round(lo * hrMax),
    max: Math.round(bounds[i + 1] * hrMax) - (i < bounds.length - 2 ? 1 : 0),
  }));
}

/** Karvonen : FC = repos + f·(max − repos). */
export function karvonen(hrRest: number, hrMax: number, fraction: number): number {
  return Math.round(hrRest + fraction * (hrMax - hrRest));
}

/** Zones de Friel sur la LTHR. */
export function frielZones(lthr: number): HrZone[] {
  const b = [0, 0.85, 0.9, 0.95, 1.0, 1.03, 1.07];
  const names = ["Z1", "Z2", "Z3", "Z4", "Z5a", "Z5b", "Z5c"];
  return names.map((name, i) => ({
    name,
    min: Math.round(b[i] * lthr),
    max: i + 1 < b.length ? Math.round(b[i + 1] * lthr) - 1 : 250,
  }));
}

/** Temps passé (s) dans chaque zone. Échantillons FC manquants ignorés. */
export function timeInZones(s: Stream, zones: HrZone[]): { name: string; seconds: number }[] {
  const out = zones.map((z) => ({ name: z.name, seconds: 0 }));
  const hr = s.hr ?? [];
  for (let i = 1; i < s.timeS.length; i++) {
    const h = hr[i];
    const dt = s.timeS[i] - s.timeS[i - 1];
    if (h == null || !(dt > 0) || dt > 10) continue;
    const k = zones.findIndex((z) => h >= z.min && h <= z.max);
    if (k >= 0) out[k].seconds += dt;
  }
  return out;
}

/** Plafond « footing facile » (bpm). */
export function easyCap(p: ScienceParams = DEFAULT_SCIENCE_PARAMS): number {
  const byMax = p.zones.easyCapPctMax * p.athlete.hrMax;
  const byLthr = p.athlete.lthr ? p.zones.easyCapPctLthr * p.athlete.lthr : Infinity;
  return Math.round(Math.min(byMax, byLthr));
}

/** Footing réellement facile ? (part du temps sous le plafond, hors début). null si pas de FC. */
export function easyRunCheck(s: Stream, p: ScienceParams = DEFAULT_SCIENCE_PARAMS) {
  const cap = easyCap(p);
  const hr = s.hr ?? [];
  const t0 = s.timeS[0] ?? 0;
  let under = 0;
  let total = 0;
  for (let i = 1; i < s.timeS.length; i++) {
    const h = hr[i];
    const dt = s.timeS[i] - s.timeS[i - 1];
    if (s.timeS[i] - t0 < p.zones.easySkipFirstS || h == null || !(dt > 0) || dt > 10) continue;
    total += dt;
    if (h <= cap) under += dt;
  }
  if (total === 0) return null;
  const share = under / total;
  return { cap, shareUnder: Math.round(share * 100) / 100, isEasy: share >= p.zones.easyMinShare };
}

// ── Découplage aérobie (Pa:HR) ──
export type DecouplingResult =
  | { value: number; ef1: number; ef2: number; reading: "sous le repère" | "à surveiller" | "au-dessus du repère" }
  | { value: null; reason: string };

/** Vitesse (m/s) par échantillon : flux de vitesse, sinon dérivée de la distance cumulée. */
function speeds(s: Stream): (number | null)[] {
  if (s.speedMps && s.speedMps.some((v) => v != null)) return s.speedMps;
  const d = s.distanceM ?? [];
  return s.timeS.map((t, i) => {
    if (i === 0 || d[i] == null || d[i - 1] == null) return null;
    const dt = t - s.timeS[i - 1];
    return dt > 0 ? (d[i]! - d[i - 1]!) / dt : null;
  });
}

export function decoupling(s: Stream, p: ScienceParams = DEFAULT_SCIENCE_PARAMS): DecouplingResult {
  const q = p.decoupling;
  const n = s.timeS.length;
  if (n < 2 || !s.hr) return { value: null, reason: "pas de FC" };
  const t0 = s.timeS[0];
  const duration = s.timeS[n - 1] - t0;
  if (duration < q.minDurationS) return { value: null, reason: `séance de moins de ${Math.round(q.minDurationS / 60)} min` };
  const v = speeds(s);
  const hr = s.hr;
  const start = t0 + q.skipFirstS;
  const mid = start + (s.timeS[n - 1] - start) / 2;
  const halves = [
    { v: [] as number[], h: [] as number[] },
    { v: [] as number[], h: [] as number[] },
  ];
  let hrCovered = 0;
  let span = 0;
  for (let i = 1; i < n; i++) {
    const t = s.timeS[i];
    if (t < start) continue;
    const dt = t - s.timeS[i - 1];
    if (!(dt > 0)) continue;
    span += dt;
    const h = hr[i];
    const sp = v[i];
    if (h == null || h <= 0) continue;
    hrCovered += dt;
    if (sp == null || sp <= 0) continue;
    const k = t < mid ? 0 : 1;
    halves[k].v.push(sp);
    halves[k].h.push(h);
  }
  if (span === 0 || hrCovered / span < q.minHrCoverage) return { value: null, reason: "FC trop incomplète" };
  const all = [...halves[0].v, ...halves[1].v];
  const cv = (sdPop(all) ?? 0) / (mean(all) ?? 1);
  if (cv > q.maxPaceCv) return { value: null, reason: "allure irrégulière (fractionné ou arrêts) : découplage non valide" };
  const ef = (k: 0 | 1) => (mean(halves[k].v)! * 60) / mean(halves[k].h)!;
  if (!halves[0].v.length || !halves[1].v.length) return { value: null, reason: "données insuffisantes" };
  const ef1 = ef(0);
  const ef2 = ef(1);
  const value = Math.round(((ef1 - ef2) / ef1) * 1000) / 10;
  const reading = value < q.watchAbove ? "sous le repère" : value <= q.highAbove ? "à surveiller" : "au-dessus du repère";
  return { value, ef1: Math.round(ef1 * 1000) / 1000, ef2: Math.round(ef2 * 1000) / 1000, reading };
}

/** Cadence en pas/min : le FIT stocke un seul pied (D22) → × 2. */
export function cadenceSpm(rawCadence: number | null | undefined, fractional = 0): number | null {
  return rawCadence == null ? null : Math.round(2 * (rawCadence + fractional));
}
