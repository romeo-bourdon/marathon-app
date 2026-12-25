// Données du coach IA hors chat (D44) : propositions de modification du plan et analyses de séance.
import type { Json } from "@/db/database.types";
import { createSupabaseServerClient } from "@/db/supabase/server";
import type { SessionContent } from "@/planner/proposal";
import type { TrainingZones } from "@/planner/types";

export interface PlanProposal {
  id: string;
  before: SessionContent;
  after: SessionContent;
  reason: string;
}

function check(what: string, error: { message: string } | null): void {
  if (error) throw new Error(`Base inaccessible (${what}) : ${error.message}`);
}

/** Zones d'entraînement de l'athlète : allure et FC d'une séance dont le type change. */
export async function getZones(): Promise<TrainingZones> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("athlete_profile").select("zones").maybeSingle();
  check("zones", error);
  if (!data) throw new Error("Profil athlète introuvable.");
  return data.zones as unknown as TrainingZones;
}

/** Enregistre une proposition ; une proposition en attente pour la même séance est remplacée. */
export async function addProposal(sessionId: string, before: SessionContent, after: SessionContent, reason: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const old = await supabase
    .from("plan_change")
    .update({ status: "replaced", decided_at: new Date().toISOString() })
    .eq("planned_session_id", sessionId)
    .eq("status", "proposed");
  check("propositions", old.error);
  const { error } = await supabase
    .from("plan_change")
    .insert({ planned_session_id: sessionId, before: before as unknown as NonNullable<Json>, after: after as unknown as NonNullable<Json>, reason: reason.slice(0, 1000) });
  check("proposition", error);
}

/** Propositions en attente dont la séance n'est pas passée. */
export async function getPendingProposals(today: string): Promise<PlanProposal[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("plan_change").select("id, before, after, reason").eq("status", "proposed").order("created_at");
  check("propositions", error);
  return (data ?? [])
    .map((r) => ({ id: r.id, reason: r.reason, before: r.before as unknown as SessionContent, after: r.after as unknown as SessionContent }))
    .filter((p) => p.before.date >= today && p.after.date >= today);
}

/** Décision de Roméo (D07). Acceptée : la séance change si elle n'a pas bougé depuis la proposition. Renvoie false sinon. */
export async function decideProposal(id: string, accept: boolean, today: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("plan_change")
    .update({ status: accept ? "accepted" : "refused", decided_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "proposed")
    .select("planned_session_id, before, after")
    .maybeSingle();
  check("décision", error);
  if (!data) return false;
  if (!accept) return true;

  const before = data.before as unknown as SessionContent;
  const after = data.after as unknown as SessionContent;
  const applied =
    before.date < today || after.date < today
      ? { data: [], error: null }
      : await supabase
          .from("planned_session")
          .update({
            date: after.date,
            type: after.type,
            title: after.title,
            details: after.details,
            distance_m: Math.round(after.distanceKm * 1000),
            pace_min_s_km: after.pace.min || null,
            pace_max_s_km: after.pace.max || null,
            hr_min: after.hr.min || null,
            hr_max: after.hr.max || null,
            origin: "coach",
          })
          .eq("id", data.planned_session_id)
          .eq("date", before.date)
          .eq("type", before.type)
          .eq("distance_m", Math.round(before.distanceKm * 1000))
          .select("id");
  if (applied.error || applied.data.length === 0) {
    // La trace ne doit jamais dire « acceptée » si le plan n'a pas changé.
    await supabase.from("plan_change").update({ status: applied.error ? "proposed" : "replaced" }).eq("id", id);
    check("plan", applied.error);
    return false;
  }
  return true;
}

export async function getSessionAnalysis(activityId: string): Promise<{ content: string; createdAt: string } | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("session_analysis").select("content, created_at").eq("activity_id", activityId).maybeSingle();
  check("analyse", error);
  return data && { content: data.content, createdAt: data.created_at };
}

export async function saveSessionAnalysis(activityId: string, content: string, model: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("session_analysis")
    .upsert({ activity_id: activityId, content: content.slice(0, 20000), model, created_at: new Date().toISOString() }, { onConflict: "activity_id" });
  check("analyse", error);
}
