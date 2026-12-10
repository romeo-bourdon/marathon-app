"use server";

import { redirect } from "next/navigation";
import { saveScienceParams } from "@/db/science";
import { validateOverride, type ScienceParamsOverride } from "@/engine/science/params";

/** Enregistre les surcharges du moteur (JSON) après vérification des clés et des types. */
export async function saveParamsAction(formData: FormData): Promise<void> {
  const raw = String(formData.get("params") ?? "").trim() || "{}";
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    redirect(`/reglages?erreur=${encodeURIComponent("JSON invalide (virgule, guillemet ?)")}`);
  }
  const errors = validateOverride(parsed);
  if (errors.length) redirect(`/reglages?erreur=${encodeURIComponent(errors.slice(0, 5).join(" · "))}`);
  await saveScienceParams(parsed as ScienceParamsOverride);
  redirect("/reglages?ok=1");
}
