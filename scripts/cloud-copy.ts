/**
 * Copie des données locales vers Supabase cloud (P3-M2) : npm run cloud:copy
 * - Lit la base locale (clé secrète de .env.local, lecture seule) et écrit dans la base cloud
 *   (clé secrète de .env.cloud, jamais commité).
 * - Copie table par table dans l'ordre des clés étrangères, en remplaçant user_id par l'id du compte en ligne.
 * - Idempotent : upsert sur la clé primaire (les id sont conservés).
 * - Termine par le tableau des nombres de lignes local / cloud pour chaque table (échec si différents).
 */
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Ordre des clés étrangères. event.activity_id → activity, athlete_profile.goal_event_id → event.
const TABLES: { name: string; key: string; batch: number }[] = [
  { name: "activity", key: "id", batch: 200 },
  { name: "activity_stream", key: "activity_id", batch: 5 },
  { name: "event", key: "id", batch: 500 },
  { name: "athlete_profile", key: "user_id", batch: 500 },
  { name: "plan", key: "id", batch: 500 },
  { name: "plan_phase", key: "id", batch: 500 },
  { name: "planned_session", key: "id", batch: 500 },
  { name: "wellness", key: "user_id,date", batch: 500 },
  { name: "sync_run", key: "id", batch: 500 },
  { name: "session_link", key: "id", batch: 500 },
  { name: "journal_entry", key: "id", batch: 500 },
  { name: "daily_checkin", key: "user_id,date", batch: 500 },
];
const PAGE = 1000; // max_rows de PostgREST

function required(env: Record<string, string | undefined>, name: string, file: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} absente de ${file} (voir .env.example)`);
  return value;
}

const admin = (url: string, key: string) =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function userIdByEmail(db: SupabaseClient, email: string, label: string): Promise<string> {
  const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!user) throw new Error(`Compte ${label} introuvable : ${email}`);
  return user.id;
}

async function readAll(db: SupabaseClient, table: string, key: string, userId: string) {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from(table)
      .select("*")
      .eq("user_id", userId)
      .order(key.split(",")[0])
      .order(key.split(",")[1] ?? key.split(",")[0])
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`${table} (lecture) : ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

async function count(db: SupabaseClient, table: string, userId: string): Promise<number> {
  const { count: n, error } = await db.from(table).select("*", { count: "exact", head: true }).eq("user_id", userId);
  if (error) throw new Error(`${table} (comptage) : ${error.message}`);
  return n ?? 0;
}

async function main() {
  const localUrl = required(process.env, "NEXT_PUBLIC_SUPABASE_URL", ".env.local");
  const localKey = required(process.env, "SUPABASE_SECRET_KEY", ".env.local");
  const localEmail = required(process.env, "SEED_USER_EMAIL", ".env.local");
  const cloudEnv = parseEnv(readFileSync(".env.cloud", "utf8"));
  const cloudUrl = required(cloudEnv, "NEXT_PUBLIC_SUPABASE_URL", ".env.cloud");
  const cloudKey = required(cloudEnv, "SUPABASE_SECRET_KEY", ".env.cloud");
  const cloudEmail = required(cloudEnv, "CLOUD_USER_EMAIL", ".env.cloud");
  if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(localUrl)) throw new Error(`La source doit être locale : ${localUrl}`);
  if (cloudUrl === localUrl) throw new Error("La base cloud et la base locale sont identiques");

  const local = admin(localUrl, localKey);
  const cloud = admin(cloudUrl, cloudKey);
  const localUser = await userIdByEmail(local, localEmail, "local");
  const cloudUser = await userIdByEmail(cloud, cloudEmail, "en ligne");

  for (const t of TABLES) {
    const rows = (await readAll(local, t.name, t.key, localUser)).map((r) => ({ ...r, user_id: cloudUser }));
    for (let i = 0; i < rows.length; i += t.batch) {
      const { error } = await cloud.from(t.name).upsert(rows.slice(i, i + t.batch), { onConflict: t.key });
      if (error) throw new Error(`${t.name} (écriture) : ${error.message}`);
    }
    console.log(`${t.name} : ${rows.length} lignes copiées`);
  }

  const report = [];
  for (const t of TABLES) {
    const [l, c] = await Promise.all([count(local, t.name, localUser), count(cloud, t.name, cloudUser)]);
    report.push({ table: t.name, local: l, cloud: c, ok: l === c ? "✓" : "✗" });
  }
  console.table(report);
  if (report.some((r) => r.local !== r.cloud)) {
    process.exitCode = 1;
    console.error("Nombres de lignes différents entre local et cloud.");
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
