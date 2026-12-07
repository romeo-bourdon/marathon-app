// Synchro en ligne (tâche planifiée et bouton, D39) : Garmin sur 14 jours + sorties téléphone, base de l'environnement courant.
import { createGarminSource } from "@/connectors/garmin";
import { todayInParis } from "@/lib/dates";
import { syncAll, type SyncAllResult } from "./index";
import { phoneRunFile } from "./phone-file";
import { supabaseSyncStore } from "./store";

/** FIT téléchargés au plus par passage (fonction Vercel limitée en durée) ; la suite au passage suivant. */
export const ONLINE_MAX_STREAMS = 15;
/** Marge : plus aucun téléchargement FIT entamé après ce délai (la fonction est limitée à ONLINE_MAX_DURATION_S). */
const STREAM_BUDGET_MS = 40_000;

export async function runOnlineSync(userId: string): Promise<SyncAllResult> {
  const apiKey = process.env.GARMIN_PERSONAL_API_KEY;
  if (!apiKey) throw new Error("GARMIN_PERSONAL_API_KEY absente de l'environnement");
  return syncAll({
    store: supabaseSyncStore,
    source: createGarminSource(apiKey),
    userId,
    today: todayInParis(),
    phoneFile: phoneRunFile,
    limits: { maxStreams: ONLINE_MAX_STREAMS, deadlineMs: Date.now() + STREAM_BUDGET_MS },
    log: (line) => console.log(`[sync] ${line}`),
  });
}
