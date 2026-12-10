// Coach IA en chat (D37, D40) : contexte calculé par le moteur + historique, réponse en flux texte.
import { streamText } from "ai";
import { buildCoachContext, COACH_SYSTEM } from "@/coach/context";
import { coachModels } from "@/coach/model";
import { getPlanStart, getRace, getSessions } from "@/db/repository";
import { addCoachMessage, getCoachMessages, getScienceInputs, getScienceParams } from "@/db/science";
import { createSupabaseServerClient } from "@/db/supabase/server";
import { scienceSnapshot } from "@/engine/science/snapshot";
import { addDays, todayInParis } from "@/lib/dates";
import { currentWeek } from "@/planner/calendar";
import { phaseForWeek } from "@/planner/plan";

export const maxDuration = 60;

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

  const today = todayInParis();
  const [race, planStart, sessions, { params }, history] = await Promise.all([getRace(), getPlanStart(), getSessions(today), getScienceParams(), getCoachMessages(20)]);
  const week = Math.max(1, currentWeek(planStart, today));
  const phase = phaseForWeek(week);
  const inputs = await getScienceInputs(today, { targetS: race.targetTimeSec, phase: phase.id });
  const snapshot = scienceSnapshot(inputs, params);
  const context = buildCoachContext({
    today,
    race: { name: race.name, date: race.date, targetTimeSec: race.targetTimeSec, targetPace: race.targetPace },
    phase: `${phase.name} (${phase.goal})`,
    week,
    snapshot,
    recent: inputs.activities.filter((a) => a.date >= addDays(today, -13)),
    plan: sessions
      .filter((s) => s.date >= addDays(today, -7) && s.date <= addDays(today, 7))
      .map((s) => ({ date: s.date, type: s.type, title: s.title, distanceKm: s.distanceKm, details: s.details, status: s.status })),
    checkins: inputs.checkins.filter((c) => c.date >= addDays(today, -6)),
    params,
  });

  await addCoachMessage("user", message);
  const messages = [...history.map((m) => ({ role: m.role, content: m.content })), { role: "user" as const, content: message }];
  const system = `${COACH_SYSTEM}\n\n# CONTEXTE (calculé par l'app, à jour)\n${context}`;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      let lastError = "";
      for (const m of models) {
        try {
          const result = streamText({ model: m.model, system, messages, maxOutputTokens: 1500, onError: ({ error }) => { lastError = String(error); } });
          for await (const t of result.textStream) {
            full += t;
            controller.enqueue(encoder.encode(t));
          }
          if (full) break;
        } catch (e) {
          lastError = String(e);
          if (full) break;
        }
      }
      if (!full) {
        const msg = `Le coach n'a pas pu répondre (quota gratuit atteint ou clé invalide). Réessaie dans une minute.${lastError ? `\n\nDétail : ${lastError.slice(0, 200)}` : ""}`;
        controller.enqueue(encoder.encode(msg));
      } else {
        await addCoachMessage("assistant", full).catch(() => undefined);
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
