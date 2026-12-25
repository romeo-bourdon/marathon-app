// Choix du modèle du coach (D40, D44) : Gemini Flash (offre gratuite) en principal, Flash-Lite puis Groq en secours.
// Indépendant du fournisseur grâce au SDK IA de Vercel ; tout se règle par variables d'environnement.
import { google } from "@ai-sdk/google";
import { groq } from "@ai-sdk/groq";
import type { LanguageModel } from "ai";

export interface CoachModel {
  label: string;
  model: LanguageModel;
}

/** Modèles disponibles, dans l'ordre d'essai. Vide si aucune clé n'est configurée. */
export function coachModels(): CoachModel[] {
  const out: CoachModel[] = [];
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const ids = [process.env.COACH_GEMINI_MODEL || "gemini-3.8-flash", process.env.COACH_GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite"];
    for (const id of new Set(ids)) out.push({ label: `Gemini (${id})`, model: google(id) });
  }
  if (process.env.GROQ_API_KEY) {
    const id = process.env.COACH_GROQ_MODEL || "openai/gpt-oss-120b";
    out.push({ label: `Groq (${id})`, model: groq(id) });
  }
  return out;
}
