"use server";

import { generateText } from "ai";
import { revalidatePath } from "next/cache";
import { COACH_SYSTEM } from "@/coach/context";
import { loadCoach } from "@/coach/load";
import { coachModels } from "@/coach/model";
import { ANALYSIS_REQUEST, sessionFacts } from "@/coach/session";
import { saveSessionAnalysis } from "@/db/coach";
import { getActivityDetail } from "@/db/repository";
import { parseUuid } from "@/lib/form";

export type AnalysisState = { error: string } | null;

/** Analyse IA d'une séance (D20) : faits calculés par le moteur → texte explicatif, enregistré. */
export async function analyseSessionAction(_previous: AnalysisState, formData: FormData): Promise<AnalysisState> {
  const id = parseUuid(formData.get("activity"));
  if (!id) return { error: "Séance introuvable." };
  const models = coachModels();
  if (models.length === 0) return { error: "Le coach n'a pas encore de clé (Gemini) dans Vercel." };
  const [data, detail] = await Promise.all([loadCoach(), getActivityDetail(id)]);
  if (!detail) return { error: "Séance introuvable." };

  const facts = sessionFacts(detail, data.sessions.find((s) => s.activityIds?.includes(id)), data.params);
  for (const m of models) {
    try {
      const { text } = await generateText({
        model: m.model,
        instructions: `${COACH_SYSTEM}\n\n# CONTEXTE (calculé par l'app, à jour)\n${data.context}`,
        prompt: `${ANALYSIS_REQUEST}\n\n# SÉANCE\n${facts}`,
        maxOutputTokens: 4000,
        maxRetries: 1,
      });
      if (!text.trim()) continue;
      await saveSessionAnalysis(id, text, m.label);
      revalidatePath("/seances/[id]", "page");
      return null;
    } catch (e) {
      console.error(`[analyse] ${m.label} :`, e);
    }
  }
  return { error: "Le coach n'a pas pu répondre (quota gratuit atteint ou clé invalide). Réessaie dans une minute." };
}
