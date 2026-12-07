/**
 * Import des sorties enregistrées au téléphone (D32, D36) : npm run import:phone
 * Lit data/imports/strava-phone-runs.json et insère chaque sortie avec source = 'manual', source_id = 'strava:<id>'
 * (idempotent : clé unique source + source_id), sans séries temporelles. Saute toute sortie dont le départ est
 * à ± 30 min d'une activité Garmin (même sortie enregistrée deux fois) et la liste. Recalcule ensuite les liaisons.
 * Logique partagée dans src/sync (D39) : en ligne, le même import tourne avec la synchro quotidienne.
 */
import { getUserIdByEmail } from "@/db/repository";
import { formatDistance } from "@/lib/format";
import { importPhoneRuns } from "@/sync";
import { phoneRunFile } from "@/sync/phone-file";
import { supabaseSyncStore } from "@/sync/store";

async function main() {
  const email = process.env.SEED_USER_EMAIL;
  if (!email) throw new Error("SEED_USER_EMAIL absente de .env.local (voir .env.example)");
  const userId = await getUserIdByEmail(email);
  const result = await importPhoneRuns(supabaseSyncStore, userId, phoneRunFile, console.log);
  result.skipped.forEach((r) => console.log(`  - ${r.localDate} ${r.sourceId} ${formatDistance(r.distanceM ?? 0)}`));
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
