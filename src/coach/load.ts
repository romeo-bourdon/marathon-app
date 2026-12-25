// Contexte complet du coach, chargé une fois par demande : partagé par le chat et l'analyse de séance.
import { buildCoachContext } from "@/coach/context";
import { getPlanStart, getRace, getSessions } from "@/db/repository";
import { getScienceInputs, getScienceParams } from "@/db/science";
import { scienceSnapshot } from "@/engine/science/snapshot";
import { addDays, todayInParis } from "@/lib/dates";
import { currentWeek } from "@/planner/calendar";
import { phaseForWeek } from "@/planner/plan";

/** Fenêtre de flux FC chargée : assez pour les footings de 14 jours et la dernière sortie longue. */
const STREAM_DAYS = 21;

export async function loadCoach() {
  const today = todayInParis();
  const [race, planStart, sessions, { params }] = await Promise.all([getRace(), getPlanStart(), getSessions(today), getScienceParams()]);
  const week = Math.max(1, currentWeek(planStart, today));
  const phase = phaseForWeek(week);
  const inputs = await getScienceInputs(today, { streamDays: STREAM_DAYS, targetS: race.targetTimeSec, phase: phase.id });
  const snapshot = scienceSnapshot(inputs, params);
  const context = buildCoachContext({
    today,
    race: { name: race.name, date: race.date, targetTimeSec: race.targetTimeSec, targetPace: race.targetPace },
    phase: `${phase.name} (${phase.goal})`,
    week,
    snapshot,
    recent: inputs.activities.filter((a) => a.date >= addDays(today, -13)),
    plan: sessions
      .filter((s) => s.date >= addDays(today, -7) && s.date <= addDays(today, 13))
      .map((s) => ({ date: s.date, type: s.type, title: s.title, distanceKm: s.distanceKm, details: s.details, status: s.status })),
    checkins: inputs.checkins.filter((c) => c.date >= addDays(today, -6)),
    params,
  });
  return { today, sessions, params, snapshot, context };
}

export type CoachData = Awaited<ReturnType<typeof loadCoach>>;
