/**
 * Synchro Garmin → base locale (mission M5, D13, D17 à D21 ; logique partagée dans src/sync, D39).
 * Lancement : npm run sync            (depuis PROJECT_START, le 2026-04-04)
 *             npm run sync -- --from AAAA-MM-JJ   (relit toujours au moins les 14 derniers jours, D31)
 * En ligne, la même synchro tourne chaque jour (/api/cron/sync) et depuis le bouton « Synchroniser ».
 */
import { createGarminSource } from "@/connectors/garmin";
import { getUserIdByEmail } from "@/db/repository";
import { PROJECT_START } from "@/db/seed/reference";
import { todayInParis } from "@/lib/dates";
import { syncGarmin, syncWindowStart } from "@/sync";
import { supabaseSyncStore } from "@/sync/store";

function parseFrom(argv: string[]): string {
  const i = argv.indexOf("--from");
  if (i === -1) return PROJECT_START;
  const value = argv[i + 1] ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("--from attend une date AAAA-MM-JJ");
  return value;
}

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} absente de .env.local (voir .env.example)`);
  return value;
}

async function main() {
  const to = todayInParis();
  const from = syncWindowStart(to, parseFrom(process.argv.slice(2)));
  const userId = await getUserIdByEmail(env("SEED_USER_EMAIL"));
  console.log(`Synchro Garmin du ${from} au ${to}…`);
  const result = await syncGarmin(supabaseSyncStore, createGarminSource(env("GARMIN_PERSONAL_API_KEY")), userId, from, to, {}, console.log);
  console.log(`Synchro terminée : ${result.upserted} lignes écrites.`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
