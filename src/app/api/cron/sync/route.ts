// Tâche planifiée Vercel (vercel.json, 1×/jour, D39) : synchro Garmin 14 jours + sorties téléphone pour le propriétaire des données.
// Protégée par CRON_SECRET (Vercel l'envoie en « Authorization: Bearer … ») ; sans le bon secret : 401.
import { timingSafeEqual } from "node:crypto";
import { getOwnerUserId } from "@/db/repository";
import { runOnlineSync } from "@/sync/online";

/** Limite de durée d'une fonction (plan Hobby) ; la synchro plafonne les FIT pour rester en dessous. */
export const maxDuration = 60;

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request): Promise<Response> {
  if (!authorized(request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await runOnlineSync(await getOwnerUserId());
    // Résumé sans données personnelles détaillées (compteurs et erreurs seulement).
    const summary = {
      ok: result.ok,
      garmin:
        "error" in result.garmin
          ? result.garmin
          : {
              from: result.garmin.from,
              to: result.garmin.to,
              received: result.garmin.received,
              fresh: result.garmin.fresh,
              streams: result.garmin.streams,
              streamsPending: result.garmin.streamsPending,
              streamFailures: result.garmin.streamFailures.length,
              wellnessDays: result.garmin.wellnessDays,
              links: result.garmin.links,
            },
      phone: "error" in result.phone ? result.phone : { total: result.phone.total, imported: result.phone.imported, skipped: result.phone.skipped.length, links: result.phone.links },
    };
    return Response.json(summary, { status: result.ok ? 200 : 500 });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
