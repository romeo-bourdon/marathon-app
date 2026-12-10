// Score de forme (SCIENCE §3) : écart à sa propre normale, questionnaire d'abord, garde-fou douleur.
// Pas d'imputation, pas de report de la veille. Tout chiffre affiché doit être recalculable à la main.

import type { ScienceParams } from "./params";
import { DEFAULT_SCIENCE_PARAMS } from "./params";
import { addDays, clamp, mean, sdSample } from "./stats";

export interface CheckinDay {
  date: string;
  /** 1–5, 5 = très fatigué. */
  fatigue: number | null;
  /** 1–5, 5 = très bien dormi. */
  sleepQuality: number | null;
  /** 1–5, 5 = très motivé. */
  motivation: number | null;
  /** Douleur d'Achille au réveil, 0–10 (D42). */
  pain: number | null;
}

export interface WellnessNight {
  date: string;
  hrvMs: number | null;
  restingHr: number | null;
  sleepS: number | null;
}

export type ComponentKey = "wellbeing" | "hrv" | "sleep" | "restingHr";
export type Light = "vert" | "orange" | "rouge";

export interface Component {
  key: ComponentKey;
  weight: number;
  /** Valeur du jour (unité : score bien-être moyen des z / ln ms / h / bpm). */
  value: number | null;
  refMean: number | null;
  refSd: number | null;
  z: number | null;
  missingReason?: string;
}

export interface Readiness {
  date: string;
  score: number | null;
  light: Light | null;
  zc: number | null;
  coverage: number;
  components: Component[];
  insufficient: boolean;
  calibration: { hrvNights: number; hrvNeeded: number; checkins: number; checkinsNeeded: number; calibrating: boolean };
  pain: { today: number | null; baseline: number | null; cap: "rouge" | "orange" | null };
  flags: string[];
}

function inWindow<T extends { date: string }>(rows: T[], from: string, to: string): T[] {
  return rows.filter((r) => r.date >= from && r.date <= to);
}

function ref(values: number[], minN: number, floor: number): { mean: number; sd: number } | null {
  if (values.length < minN) return null;
  const sd = sdSample(values) ?? 0;
  return { mean: mean(values)!, sd: Math.max(sd, floor) };
}

export function readiness(
  checkins: CheckinDay[],
  nights: WellnessNight[],
  today: string,
  p: ScienceParams = DEFAULT_SCIENCE_PARAMS,
): Readiness {
  const r = p.readiness;
  const yesterday = addDays(today, -1);
  const zOf = (v: number, m: { mean: number; sd: number }, sens = 1) =>
    clamp((sens * (v - m.mean)) / m.sd, -r.zClamp, r.zClamp);
  const flags: string[] = [];

  // ── Bien-être (questionnaire) ──
  const otherRefFrom = addDays(today, -r.otherRefDays);
  const refCheckins = inWindow(checkins, otherRefFrom, yesterday);
  const todayCheckin = checkins.find((c) => c.date === today) ?? null;
  const items: { get: (c: CheckinDay) => number | null }[] = [
    { get: (c) => (c.fatigue === null ? null : 6 - c.fatigue) },
    { get: (c) => c.sleepQuality },
    { get: (c) => c.motivation },
  ];
  const itemZ: number[] = [];
  for (const it of items) {
    const v = todayCheckin ? it.get(todayCheckin) : null;
    const m = ref(
      refCheckins.map(it.get).filter((x): x is number => x !== null),
      r.otherRefMinValues,
      r.sdFloor.likert,
    );
    if (v !== null && m) itemZ.push(zOf(v, m));
  }
  const wellbeing: Component = {
    key: "wellbeing",
    weight: r.weights.wellbeing,
    value: itemZ.length ? round2(mean(itemZ)!) : null,
    refMean: itemZ.length ? 0 : null,
    refSd: itemZ.length ? 1 : null,
    z: itemZ.length ? round2(mean(itemZ)!) : null,
    missingReason: !todayCheckin ? "questionnaire du jour non rempli" : itemZ.length ? undefined : "référence insuffisante",
  };

  // ── VFC (ln rMSSD) ──
  const lnHrv = (from: string, to: string) =>
    inWindow(nights, from, to)
      .filter((n) => n.hrvMs !== null && n.hrvMs > 0)
      .map((n) => Math.log(n.hrvMs!));
  const hrvRefVals = lnHrv(addDays(today, -r.hrvRefDays), yesterday);
  const hrvRefFallback = lnHrv(addDays(today, -r.hrvRefFallbackDays), yesterday);
  const hrvRef =
    ref(hrvRefVals, r.hrvRefMinNights, r.sdFloor.lnHrv) ?? ref(hrvRefFallback, r.hrvRefMinNights, r.sdFloor.lnHrv);
  const hrvWin = lnHrv(addDays(today, -(r.hrvWindowDays - 1)), today);
  const hrvVal = hrvWin.length >= r.hrvWindowMinNights ? mean(hrvWin)! : null;
  let hrvZ: number | null = null;
  if (hrvVal !== null && hrvRef) {
    const raw = (hrvVal - hrvRef.mean) / hrvRef.sd;
    if (raw > r.hrvHighFlagZ) flags.push("VFC nettement au-dessus de ta normale (information)");
    hrvZ = Math.min(clamp(raw, -r.zClamp, r.zClamp), r.hrvZCap);
  }
  const hrv: Component = {
    key: "hrv",
    weight: r.weights.hrv,
    value: hrvVal === null ? null : round3(hrvVal),
    refMean: hrvRef ? round3(hrvRef.mean) : null,
    refSd: hrvRef ? round3(hrvRef.sd) : null,
    z: hrvZ === null ? null : round2(hrvZ),
    missingReason:
      hrvVal === null
        ? `moins de ${r.hrvWindowMinNights} nuits de VFC sur ${r.hrvWindowDays} jours`
        : hrvRef
          ? undefined
          : `référence VFC en calibration (${hrvRefVals.length}/${r.hrvRefMinNights} nuits)`,
  };

  // ── Sommeil (durée de la nuit précédente) ──
  const sleepRef = ref(
    inWindow(nights, otherRefFrom, yesterday)
      .filter((n) => n.sleepS !== null)
      .map((n) => n.sleepS! / 3600),
    r.otherRefMinValues,
    r.sdFloor.sleepH,
  );
  const lastNight = nights.find((n) => n.date === today)?.sleepS ?? null;
  const sleepVal = lastNight === null ? null : lastNight / 3600;
  const sleep: Component = {
    key: "sleep",
    weight: r.weights.sleep,
    value: sleepVal === null ? null : round2(sleepVal),
    refMean: sleepRef ? round2(sleepRef.mean) : null,
    refSd: sleepRef ? round2(sleepRef.sd) : null,
    z: sleepVal !== null && sleepRef ? round2(zOf(sleepVal, sleepRef)) : null,
    missingReason: sleepVal === null ? "pas de sommeil mesuré cette nuit" : sleepRef ? undefined : "référence insuffisante",
  };

  // ── FC de repos (sens −1) ──
  const rhrRef = ref(
    inWindow(nights, otherRefFrom, yesterday)
      .filter((n) => n.restingHr !== null)
      .map((n) => n.restingHr!),
    r.otherRefMinValues,
    r.sdFloor.restingHr,
  );
  const rhrWin = inWindow(nights, addDays(today, -(r.restingHrWindowDays - 1)), today)
    .filter((n) => n.restingHr !== null)
    .map((n) => n.restingHr!);
  const rhrVal = rhrWin.length >= r.restingHrWindowMin ? mean(rhrWin)! : null;
  const restingHr: Component = {
    key: "restingHr",
    weight: r.weights.restingHr,
    value: rhrVal === null ? null : round1(rhrVal),
    refMean: rhrRef ? round1(rhrRef.mean) : null,
    refSd: rhrRef ? round2(rhrRef.sd) : null,
    z: rhrVal !== null && rhrRef ? round2(zOf(rhrVal, rhrRef, -1)) : null,
    missingReason:
      rhrVal === null ? `moins de ${r.restingHrWindowMin} mesures sur ${r.restingHrWindowDays} jours` : rhrRef ? undefined : "référence insuffisante",
  };

  const components = [wellbeing, hrv, sleep, restingHr];
  const present = components.filter((c) => c.z !== null);
  const coverage = round2(present.reduce((s, c) => s + c.weight, 0));
  const insufficient = coverage < r.minCoverage || (wellbeing.z === null && hrv.z === null);

  let zc: number | null = null;
  let score: number | null = null;
  let light: Light | null = null;
  if (!insufficient) {
    zc = present.reduce((s, c) => s + c.weight * c.z!, 0) / present.reduce((s, c) => s + c.weight, 0);
    score = clamp(Math.round(r.scoreCenter + r.scoreSlope * zc), 0, 100);
    const below = present.filter((c) => c.z! < r.greenZ).length;
    light = zc < r.redZ ? "rouge" : zc < r.greenZ || below >= r.orangeIfComponentsBelow ? "orange" : "vert";
    zc = round2(zc);
  }

  // ── Garde-fou douleur (A2, A3) : passe avant tout ──
  const pp = p.pain;
  const painToday = todayCheckin?.pain ?? null;
  const prevPains = inWindow(checkins, addDays(today, -pp.baselineDays), yesterday)
    .map((c) => c.pain)
    .filter((x): x is number => x !== null);
  const painBaseline = prevPains.length ? round1(mean(prevPains)!) : null;
  let cap: "rouge" | "orange" | null = null;
  if (painToday !== null) {
    if (painToday >= pp.morningRed) cap = "rouge";
    else if (painToday >= pp.morningOrange || (painBaseline !== null && painToday >= painBaseline + pp.morningDeltaVsBaseline)) cap = "orange";
  }
  if (cap === "rouge") {
    light = "rouge";
    if (score !== null) score = Math.min(score, pp.redScoreCap);
  } else if (cap === "orange") {
    if (light === null || light === "vert") light = "orange";
    if (score !== null) score = Math.min(score, pp.orangeScoreCap);
  }

  const hrvNights = hrvRefVals.length;
  const nCheckins = refCheckins.length;
  return {
    date: today,
    score,
    light,
    zc,
    coverage,
    components,
    insufficient,
    calibration: {
      hrvNights,
      hrvNeeded: r.hrvRefMinNights,
      checkins: nCheckins,
      checkinsNeeded: r.otherRefMinValues,
      calibrating: hrvNights < r.hrvRefMinNights || nCheckins < r.otherRefMinValues,
    },
    pain: { today: painToday, baseline: painBaseline, cap },
    flags,
  };
}

const round1 = (x: number) => Math.round(x * 10) / 10;
const round2 = (x: number) => Math.round(x * 100) / 100;
const round3 = (x: number) => Math.round(x * 1000) / 1000;
