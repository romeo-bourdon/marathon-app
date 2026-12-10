// Lecture des données du moteur scientifique (D41, D42) : un seul aller-retour par table.
// Les calculs restent dans src/engine/science/ (fonctions pures).

import { createSupabaseServerClient } from "@/db/supabase/server";
import { PROJECT_START, REFERENCE_PERFORMANCES } from "@/db/seed/reference";
import type { RedFlag } from "@/engine/science/alerts";
import { RED_FLAG_LABELS } from "@/engine/science/alerts";
import { withParams, type ScienceParams, type ScienceParamsOverride } from "@/engine/science/params";
import { vdotFromRace } from "@/engine/science/predict";
import type { ScienceActivity, ScienceInputs } from "@/engine/science/snapshot";
import type { Stream } from "@/engine/science/stream";
import { addDays } from "@/lib/dates";

function asList<T>(v: T | T[] | null | undefined): T[] {
  return v == null ? [] : Array.isArray(v) ? v : [v];
}

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`Lecture impossible (${what}) : ${error?.message ?? "aucune donnée"}`);
}

/** Réglages du moteur : défauts surchargés par athlete_profile.science_params. */
export async function getScienceParams(): Promise<{ params: ScienceParams; override: ScienceParamsOverride }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("athlete_profile").select("science_params").maybeSingle();
  if (error) fail("réglages", error);
  const override = (data?.science_params ?? {}) as ScienceParamsOverride;
  return { params: withParams(override), override };
}

export async function saveScienceParams(override: ScienceParamsOverride): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Non connecté.");
  const { error } = await supabase.from("athlete_profile").update({ science_params: override as never }).eq("user_id", user.id);
  if (error) throw new Error(`Écriture impossible (réglages) : ${error.message}`);
}

/**
 * Toutes les entrées du snapshot. `streamDays` : nombre de jours de flux FC/vitesse chargés
 * (0 = aucun : écran Aujourd'hui et coach, rapides ; ~120 sur l'écran Données).
 */
export async function getScienceInputs(
  today: string,
  opts: { streamDays?: number; targetS: number; phase: string | null },
): Promise<ScienceInputs> {
  const supabase = await createSupabaseServerClient();
  const since90 = addDays(today, -90);
  const [acts, checkins, wellness, events] = await Promise.all([
    supabase
      .from("activity")
      .select(
        "id, local_date, sport, distance_m, moving_time_s, elapsed_time_s, avg_hr, journal_entry (rpe, pain, red_flags, comment), session_link (planned_session (type))",
      )
      .gte("local_date", PROJECT_START)
      .lte("local_date", today)
      .order("local_date"),
    supabase.from("daily_checkin").select("date, fatigue, sleep_quality, motivation, pain, note").gte("date", since90).lte("date", today),
    supabase.from("wellness").select("date, hrv_ms, resting_hr, sleep_s").gte("date", since90).lte("date", today),
    supabase.from("event").select("name, date, distance_m, activity (moving_time_s)").lte("date", today),
  ]);
  if (acts.error) fail("activités", acts.error);
  if (checkins.error) fail("questionnaires", checkins.error);
  if (wellness.error) fail("bien-être", wellness.error);
  if (events.error) fail("échéances", events.error);

  const allowed = Object.keys(RED_FLAG_LABELS);
  const activities: ScienceActivity[] = acts.data.map((a) => {
    const j = asList(a.journal_entry)[0] ?? null;
    const link = asList(a.session_link)[0] ?? null;
    const ps = link ? asList(link.planned_session)[0] ?? null : null;
    return {
      id: a.id,
      date: a.local_date,
      sport: a.sport,
      distanceM: a.distance_m ?? 0,
      movingS: a.moving_time_s ?? 0,
      elapsedS: a.elapsed_time_s,
      avgHr: a.avg_hr,
      rpe: j?.rpe ?? null,
      pain: j?.pain ?? null,
      redFlags: (j?.red_flags ?? []).filter((f): f is RedFlag => allowed.includes(f)),
      comment: j?.comment ?? null,
      plannedType: ps?.type ?? null,
    };
  });

  let streams: Record<string, Stream> | undefined;
  if (opts.streamDays && opts.streamDays > 0) {
    const from = addDays(today, -opts.streamDays);
    const ids = activities.filter((a) => a.date >= from).map((a) => a.id);
    streams = {};
    for (let i = 0; i < ids.length; i += 20) {
      const { data, error } = await supabase
        .from("activity_stream")
        .select("activity_id, time_s, hr, distance_m, speed_mps")
        .in("activity_id", ids.slice(i, i + 20));
      if (error) fail("séries", error);
      for (const s of data) streams[s.activity_id] = { timeS: s.time_s, hr: s.hr, distanceM: s.distance_m, speedMps: s.speed_mps };
    }
  }

  // Référence de prédiction : meilleur VDOT des 180 derniers jours (échéances passées + références réelles).
  const perfs = [
    ...REFERENCE_PERFORMANCES,
    ...events.data.flatMap((e) => {
      const t = asList(e.activity)[0]?.moving_time_s;
      return t ? [{ name: e.name, date: e.date, distanceM: e.distance_m, timeS: t }] : [];
    }),
  ].filter((r) => r.date >= addDays(today, -180) && r.date <= today && r.distanceM >= 3000);
  const race = perfs.sort((x, y) => vdotFromRace(y.distanceM, y.timeS) - vdotFromRace(x.distanceM, x.timeS))[0] ?? null;

  return {
    today,
    start: PROJECT_START,
    activities,
    checkins: checkins.data.map((c) => ({
      date: c.date,
      fatigue: c.fatigue,
      sleepQuality: c.sleep_quality,
      motivation: c.motivation,
      pain: c.pain,
      note: c.note,
    })),
    nights: wellness.data.map((w) => ({ date: w.date, hrvMs: w.hrv_ms, restingHr: w.resting_hr, sleepS: w.sleep_s })),
    streams,
    race,
    targetS: opts.targetS,
    phase: opts.phase,
  };
}

// ── Coach IA : historique (D40) ──
export interface CoachMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export async function getCoachMessages(limit = 40): Promise<CoachMessage[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("coach_message").select("id, role, content, created_at").order("created_at", { ascending: false }).limit(limit);
  if (error) fail("coach", error);
  return data.reverse().map((m) => ({ id: m.id, role: m.role as CoachMessage["role"], content: m.content, createdAt: m.created_at }));
}

export async function addCoachMessage(role: CoachMessage["role"], content: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("coach_message").insert({ role, content: content.slice(0, 20000) });
  if (error) throw new Error(`Écriture impossible (coach) : ${error.message}`);
}

export async function clearCoachMessages(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Non connecté.");
  const { error } = await supabase.from("coach_message").delete().eq("user_id", user.id);
  if (error) throw new Error(`Suppression impossible (coach) : ${error.message}`);
}
