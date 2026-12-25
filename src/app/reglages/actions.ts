"use server";

import { redirect } from "next/navigation";
import { getScienceParams, saveScienceParams } from "@/db/science";
import { validateOverride, type ScienceParamsOverride } from "@/engine/science/params";
import { mergeFields } from "./fields";

/** Réglages courants : champs bornés, fusionnés avec les réglages avancés existants. */
export async function saveFieldsAction(formData: FormData): Promise<void> {
  const { override } = await getScienceParams();
  const r = mergeFields(override, (path) => String(formData.get(path) ?? ""));
  if (r.errors.length) redirect(`/reglages?erreur=${encodeURIComponent(r.errors.join(" · "))}`);
  await saveScienceParams(r.override);
  redirect("/reglages?ok=1");
}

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
