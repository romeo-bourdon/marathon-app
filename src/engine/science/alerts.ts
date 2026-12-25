// Règles d'alerte A1–A8 (SCIENCE §7). La douleur passe avant la charge ; une seule alerte de charge.
// Messages factuels, sans vocabulaire médical ni « risque x % ». L'app n'est pas un dispositif médical.

import type { ScienceParams } from "./params";
import { DEFAULT_SCIENCE_PARAMS } from "./params";
import { addDays, daysBetween, mean } from "./stats";
import type { Light } from "./readiness";

export type RedFlag = "snap" | "sudden_pain" | "tiptoe";
export const RED_FLAG_LABELS: Record<RedFlag, string> = {
  snap: "Claquement ou sensation de coup dans le mollet / talon",
  sudden_pain: "Douleur brutale au tendon",
  tiptoe: "Impossible de monter sur la pointe du pied",
};

export type AlertLevel = "urgent" | "fort" | "attention" | "info";

export interface Alert {
  code: "A1" | "A2" | "A3" | "A4" | "A5" | "A6" | "A7" | "A8" | "I1";
  level: AlertLevel;
  title: string;
  message: string;
  source: string;
}

export interface AlertInput {
  today: string;
  /** Questionnaires du matin (douleur 0–10). */
  mornings: { date: string; pain: number | null }[];
  /** Journal après séance (douleur 0–10, signes d'alerte cochés). */
  sessions: { date: string; pain: number | null; redFlags: RedFlag[] }[];
  /** Courses (marche exclue par l'appelant ou ici via l'allure). */
  runs: { date: string; distanceM: number; movingS: number }[];
  /** Feu du score de forme par jour (le plus récent en dernier), et si la douleur l'a plafonné. */
  lights: { date: string; light: Light | null; painCapped: boolean }[];
  /** Phase du plan en cours, pour l'information I1. */
  phase?: string | null;
}

const SRC = {
  nhs: "Référentiel clinique NHS (rupture du tendon d'Achille)",
  silbernagel: "Silbernagel 2007 ; modèle de surveillance de la douleur",
  cpg: "Recommandation de pratique clinique JOSPT 2024",
  runsafe: "Garmin-RUNSAFE 2025 (5 205 coureurs, cohorte)",
  nielsen: "Nielsen 2014 ; Damsted 2019 (association faible)",
  vesterinen: "Conception Target 42 (leçon de Vesterinen 2016)",
  fokkema: "Fokkema 2020 (INSPIRE, 441 marathoniens)",
};

/** Nombre affiché en français (virgule décimale). */
const fr = (x: number, digits: number) => x.toFixed(digits).replace(".", ",");

/** Lundi de la semaine ISO contenant `date`. */
function weekStart(date: string): string {
  const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(date, -dow);
}

export function alerts(input: AlertInput, p: ScienceParams = DEFAULT_SCIENCE_PARAMS): Alert[] {
  const out: Alert[] = [];
  const { today } = input;
  const pp = p.pain;
  const isRun = (r: { distanceM: number; movingS: number }) =>
    r.distanceM > 0 && r.movingS / (r.distanceM / 1000) <= p.load.walkPaceSPerKm;
  const runs = input.runs.filter(isRun).sort((a, b) => a.date.localeCompare(b.date));

  // A1 — signes de rupture déclarés dans les 3 derniers jours.
  const recentFlags = input.sessions.filter((s) => daysBetween(s.date, today) <= 2 && daysBetween(s.date, today) >= 0 && s.redFlags.length > 0);
  if (recentFlags.length) {
    out.push({
      code: "A1",
      level: "urgent",
      title: "Signe d'alerte déclaré",
      message: "Arrête de courir et consulte rapidement un professionnel de santé.",
      source: SRC.nhs,
    });
    return out; // aucun autre conseil
  }

  // A2 / A3 — douleur au réveil.
  const morning = input.mornings.find((m) => m.date === today)?.pain ?? null;
  const prev = input.mornings
    .filter((m) => m.date < today && m.date >= addDays(today, -pp.baselineDays) && m.pain !== null)
    .map((m) => m.pain!);
  const baseline = mean(prev);
  if (morning !== null && morning >= pp.morningRed) {
    out.push({
      code: "A2",
      level: "fort",
      title: `Douleur au réveil : ${morning}/10`,
      message: "Douleur élevée signalée : pas de séance de qualité aujourd'hui. Si elle persiste, demande l'avis d'un professionnel.",
      source: SRC.silbernagel,
    });
  } else if (
    morning !== null &&
    (morning >= pp.morningOrange || (baseline !== null && morning >= baseline + pp.morningDeltaVsBaseline))
  ) {
    out.push({
      code: "A3",
      level: "attention",
      title: `Douleur au réveil : ${morning}/10${baseline !== null ? ` (habituel ≈ ${Math.round(baseline * 10) / 10})` : ""}`,
      message:
        "Ta douleur ce matin n'est pas revenue à ton niveau habituel. Le modèle de surveillance de la douleur suggère d'alléger la prochaine séance.",
      source: SRC.silbernagel,
    });
  }

  // A4 — douleur après la dernière séance (hier ou aujourd'hui).
  const lastSession = input.sessions
    .filter((s) => s.pain !== null && daysBetween(s.date, today) >= 0 && daysBetween(s.date, today) <= 1)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (lastSession && lastSession.pain! > pp.afterSessionWarnAbove) {
    out.push({
      code: "A4",
      level: lastSession.pain! >= pp.afterSessionStrong ? "fort" : "attention",
      title: `Douleur après séance : ${lastSession.pain}/10`,
      message: "Douleur au-delà du repère du modèle (5/10 pendant ou juste après l'effort). Surveille-la demain matin.",
      source: SRC.silbernagel,
    });
  }

  // A5 — persistance : N matins consécutifs ≥ seuil orange.
  let streak = 0;
  for (let d = today; ; d = addDays(d, -1)) {
    const m = input.mornings.find((x) => x.date === d);
    if (m && m.pain !== null && m.pain >= pp.morningOrange) streak++;
    else break;
  }
  if (streak >= pp.persistentMornings) {
    out.push({
      code: "A5",
      level: "fort",
      title: `Douleur persistante (${streak} matins)`,
      message: "Demande l'avis d'un kiné ou d'un médecin du sport.",
      source: SRC.cpg,
    });
  }

  // A6 / A7 — une seule alerte de charge (la plus forte).
  const loadAlerts: Alert[] = [];
  const last = runs.filter((r) => daysBetween(r.date, today) >= 0 && daysBetween(r.date, today) <= 1).at(-1);
  if (last) {
    const before = runs.filter((r) => r.date < last.date && daysBetween(r.date, last.date) <= p.load.spikeLookbackDays);
    const longest = Math.max(0, ...before.map((r) => r.distanceM));
    if (longest > 0) {
      const ratio = last.distanceM / longest - 1;
      const lvl: AlertLevel | null =
        ratio > p.load.spikeStrong ? "fort" : ratio > p.load.spikeWarn ? "attention" : ratio > p.load.spikeInfo ? "info" : null;
      if (lvl) {
        loadAlerts.push({
          code: "A6",
          level: lvl,
          title: `Séance +${Math.round(ratio * 100)} % vs ta plus longue sortie des ${p.load.spikeLookbackDays} jours`,
          message: `${fr((last.distanceM / 1000), 1)} km contre ${fr((longest / 1000), 1)} km. Dans une grande étude, ce type de pic était associé à plus de blessures de surmenage.`,
          source: SRC.runsafe,
        });
      }
    }
  }
  const ws = weekStart(today);
  const weekKm = runs.filter((r) => r.date >= ws && r.date <= today).reduce((s, r) => s + r.distanceM, 0) / 1000;
  const prevWeeks: number[] = [];
  for (let k = 1; k <= p.load.weeklyLookbackWeeks; k++) {
    const a = addDays(ws, -7 * k);
    const b = addDays(a, 6);
    prevWeeks.push(runs.filter((r) => r.date >= a && r.date <= b).reduce((s, r) => s + r.distanceM, 0) / 1000);
  }
  const prevMean = mean(prevWeeks) ?? 0;
  if (prevMean > 0 && weekKm > prevMean * (1 + p.load.weeklyWarn)) {
    loadAlerts.push({
      code: "A7",
      level: "attention",
      title: `Semaine à ${fr(weekKm, 1)} km (moyenne des ${p.load.weeklyLookbackWeeks} précédentes : ${fr(prevMean, 1)} km)`,
      message: "Hausse de volume nette par rapport à tes dernières semaines.",
      source: SRC.nielsen,
    });
  }
  const rank: Record<AlertLevel, number> = { urgent: 0, fort: 1, attention: 2, info: 3 };
  loadAlerts.sort((a, b) => rank[a.level] - rank[b.level]);
  if (loadAlerts[0]) out.push(loadAlerts[0]);

  // A8 — écart prolongé sans douleur.
  const lastLights = input.lights.filter((l) => l.date <= today).slice(-p.load.prolongedDays);
  if (
    lastLights.length === p.load.prolongedDays &&
    lastLights.every((l) => (l.light === "orange" || l.light === "rouge") && !l.painCapped)
  ) {
    out.push({
      code: "A8",
      level: "info",
      title: `Score de forme bas depuis ${p.load.prolongedDays} jours`,
      message: "Écart prolongé : revois le contexte (stress, sommeil, plan) plutôt que d'alléger en boucle.",
      source: SRC.vesterinen,
    });
  }

  // I1 — volume moyen bas pendant le bloc spécifique (information de performance).
  if (input.phase === "specifique") {
    const avg4 = mean(prevWeeks) ?? 0;
    if (avg4 < p.load.lowVolumeKm) {
      out.push({
        code: "I1",
        level: "info",
        title: `Volume moyen ${fr(avg4, 0)} km/sem`,
        message: `Sous ${p.load.lowVolumeKm} km/sem, les marathoniens de l'étude INSPIRE finissaient en moyenne ~6 min plus lentement.`,
        source: SRC.fokkema,
      });
    }
  }

  return out; // ordre d'insertion : douleur, puis charge, puis contexte
}
