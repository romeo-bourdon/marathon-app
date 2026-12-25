// Coach IA en chat (D37, D40, D44) : contexte calculé par le moteur, outils, historique ; réponse en flux texte.
import { isStepCount, streamText } from "ai";
import { COACH_SYSTEM } from "@/coach/context";
import { loadCoach } from "@/coach/load";
import { coachModels } from "@/coach/model";
import { coachTools } from "@/coach/tools";
import { addCoachMessage, getCoachMessages } from "@/db/science";
import { createSupabaseServerClient } from "@/db/supabase/server";

export const maxDuration = 60;

/** Appels au modèle par réponse : lire une séance, proposer, puis répondre. */
const MAX_STEPS = 4;

export async function POST(request: Request): Promise<Response> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Non connecté.", { status: 401 });

  const body = (await request.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 4000) : "";
  if (!message) return new Response("Message vide.", { status: 400 });

  const models = coachModels();
  if (models.length === 0) {
    return new Response("Le coach n'a pas encore de clé : ajoute GOOGLE_GENERATIVE_AI_API_KEY dans Vercel (D40), puis redéploie.", { status: 503 });
  }

  const [data, history] = await Promise.all([loadCoach(), getCoachMessages(20)]);
  await addCoachMessage("user", message);
  const messages = [...history.map((m) => ({ role: m.role, content: m.content })), { role: "user" as const, content: message }];
  const instructions = `${COACH_SYSTEM}\n\n# CONTEXTE (calculé par l'app, à jour)\n${data.context}`;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      let proposed = false;
      const send = (t: string) => {
        full += t;
        controller.enqueue(encoder.encode(t));
      };
      for (const m of models) {
        try {
          const result = streamText({
            model: m.model,
            instructions,
            messages,
            tools: coachTools(data, () => (proposed = true)),
            stopWhen: isStepCount(MAX_STEPS),
            maxOutputTokens: 4000,
            maxRetries: 1,
            abortSignal: request.signal,
            onError: ({ error }) => console.error(`[coach] ${m.label} :`, error),
          });
          for await (const t of result.textStream) send(t);
        } catch (e) {
          console.error(`[coach] ${m.label} :`, e);
        }
        if (full || proposed || request.signal.aborted) break;
      }
      try {
        if (!full && proposed) send("J'ai préparé une modification du plan : elle t'attend au-dessus de la conversation.");
        if (full) await addCoachMessage("assistant", full);
        else controller.enqueue(encoder.encode("Le coach n'a pas pu répondre (quota gratuit atteint ou clé invalide). Réessaie dans une minute."));
      } catch (e) {
        console.error("[coach] enregistrement :", e);
      }
      try {
        controller.close();
      } catch {
        // Le navigateur a déjà fermé la connexion.
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
