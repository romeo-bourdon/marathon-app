"use server";

import { refresh } from "next/cache";
import { getCurrentUserId } from "@/db/repository";
import { runOnlineSync } from "@/sync/online";

export type SyncState = { status: "idle" } | { status: "ok" | "partial" | "error"; message: string };

/** Bouton « Synchroniser » d'Aujourd'hui (D39) : même synchro que la tâche planifiée, pour l'utilisateur connecté. */
export async function syncNowAction(): Promise<SyncState> {
  let state: SyncState;
  try {
    const result = await runOnlineSync(await getCurrentUserId());
    if (result.ok) {
      state = { status: "ok", message: "Synchro terminée." };
    } else {
      const failed = ["error" in result.garmin ? "Garmin" : null, "error" in result.phone ? "sorties téléphone" : null].filter(Boolean).join(" et ");
      state = { status: "partial", message: `Synchro incomplète : échec ${failed}.` };
    }
  } catch (e) {
    console.error("[sync] bouton :", e);
    state = { status: "error", message: "La synchro a échoué. Réessaie plus tard." };
  }
  refresh();
  return state;
}
