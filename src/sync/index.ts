/**
 * Synchro partagée (P3-M3, D39) : utilisée par `npm run sync` / `npm run import:phone` (local),
 * la tâche planifiée `/api/cron/sync` et le bouton « Synchroniser » d'Aujourd'hui (en ligne).
 *
 * 1. Garmin (D13, D21, D31) : activités de la fenêtre (nouvelles insérées, existantes mises à jour sans
 *    toucher au ressenti montre), séries FIT manquantes (plafonnées par passage, la suite au suivant),
 *    bien-être, recalcul des liaisons (D28 à D30), entrée sync_run.
 * 2. Sorties téléphone (D32, D36) : data/imports/strava-phone-runs.json, en sautant toute sortie à ± 30 min
 *    d'une activité Garmin, recalcul des liaisons, entrée sync_run.
 *
 * Pas de logique métier ici : orchestre connectors/, db/ et engine/. Le stockage est injecté (tests).
 */
import type { DataSource, NeutralActivity, NeutralStream } from "@/connectors/types";
import { phoneRunToActivity, type PhoneRunFile } from "@/connectors/phone-import";
import type { Json } from "@/db/database.types";
import { toActivityInput } from "@/db/mappers";
import type { ActivityInput, StreamInput, SyncSource, WellnessInput } from "@/db/repository";
import { isSameRun } from "@/engine/activity";
import { addDays } from "@/lib/dates";

/** Fenêtre minimale relue à chaque synchro, pour récupérer les corrections faites dans Garmin Connect (D31). */
export const REREAD_DAYS = 14;

/** Accès à la base utilisé par la synchro (implémentation réelle : `db/repository` + `db/relink`). */
export interface SyncStore {
  getActivitySourceIds(userId: string, source: SyncSource): Promise<Set<string>>;
  getActivityStarts(userId: string, source: SyncSource): Promise<{ startTime: string; date: string }[]>;
  /** Parmi ces activités, celles qui ont déjà des séries temporelles. */
  getStreamActivityIds(userId: string, activityIds: string[]): Promise<Set<string>>;
  upsertActivities(userId: string, rows: ActivityInput[]): Promise<{ id: string; source_id: string }[]>;
  upsertStreams(userId: string, rows: StreamInput[]): Promise<number>;
  upsertWellness(userId: string, rows: WellnessInput[]): Promise<number>;
  relink(userId: string, from: string, to: string): Promise<{ created: number; deleted: number; manual: number }>;
  startSyncRun(userId: string, source: SyncSource, rangeFrom: string, rangeTo: string): Promise<string>;
  finishSyncRun(
    id: string,
    result: { status: "success"; upserted: number } | { status: "error"; upserted: number; error: string },
  ): Promise<void>;
}

export interface SyncLimits {
  /** Nombre max. de fichiers FIT téléchargés par passage (le reste au passage suivant). */
  maxStreams?: number;
  /** Heure limite (ms epoch) au-delà de laquelle on n'entame plus de téléchargement FIT. */
  deadlineMs?: number;
}

export type Log = (line: string) => void;

export interface GarminResult {
  from: string;
  to: string;
  received: number;
  fresh: number;
  updated: number;
  streams: number;
  streamFailures: string[];
  /** Séries restant à télécharger au prochain passage (limite atteinte). */
  streamsPending: number;
  wellnessDays: number;
  links: { created: number; deleted: number; manual: number };
  upserted: number;
}

export interface PhoneResult {
  total: number;
  imported: number;
  skipped: NeutralActivity[];
  links: { created: number; deleted: number; manual: number };
}

// Les tableaux Postgres acceptent des null (mesure absente à un instant) ; les types générés ne le disent pas.
const toStreamInput = (activityId: string, s: NeutralStream): StreamInput => ({
  activity_id: activityId,
  time_s: s.timeS,
  distance_m: s.distanceM as number[],
  hr: s.hr as number[],
  speed_mps: s.speedMps as number[],
  altitude_m: s.altitudeM as number[],
  cadence: s.cadence as number[],
  lat: s.lat as number[],
  lng: s.lng as number[],
});

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Début de la fenêtre : la date demandée, mais toujours au moins les REREAD_DAYS derniers jours (D31). */
export function syncWindowStart(today: string, requested?: string): string {
  const minFrom = addDays(today, -REREAD_DAYS);
  return requested && requested < minFrom ? requested : minFrom;
}

/** Synchro Garmin entre deux dates (incluses). Ouvre et ferme une entrée sync_run. */
export async function syncGarmin(
  store: SyncStore,
  source: DataSource,
  userId: string,
  from: string,
  to: string,
  limits: SyncLimits = {},
  log: Log = () => {},
): Promise<GarminResult> {
  const runId = await store.startSyncRun(userId, "garmin", from, to);
  let upserted = 0;
  try {
    // 1. Activités : nouvelles insérées (avec leur détail) ; existantes mises à jour (D31), sans toucher au
    //    ressenti saisi sur la montre, qui n'est pas redemandé (D20).
    const known = await store.getActivitySourceIds(userId, "garmin");
    const activities = await source.fetchActivities(from, to, { knownSourceIds: known });
    const fresh = activities.filter((a) => !known.has(a.sourceId));
    const updates = activities
      .filter((a) => known.has(a.sourceId))
      .map((a) => {
        const row = toActivityInput("garmin", a);
        delete row.device_rpe;
        delete row.device_feel;
        return row;
      });
    const rows = [
      ...(await store.upsertActivities(userId, fresh.map((a) => toActivityInput("garmin", a)))),
      ...(await store.upsertActivities(userId, updates)),
    ];
    upserted += rows.length;
    const idBySource = new Map(rows.map((r) => [r.source_id, r.id]));
    log(`Activités : ${activities.length} reçues, dont ${fresh.length} nouvelles et ${updates.length} mises à jour.`);

    // 2. Séries temporelles (FIT) manquantes dans la fenêtre, les plus récentes d'abord, dans la limite du passage.
    const withStream = await store.getStreamActivityIds(userId, rows.map((r) => r.id));
    const missing = activities
      .filter((a) => idBySource.has(a.sourceId) && !withStream.has(idBySource.get(a.sourceId)!))
      .sort((a, b) => b.startTime.localeCompare(a.startTime));
    const maxStreams = limits.maxStreams ?? Infinity;
    let streams = 0;
    let attempted = 0;
    const streamFailures: string[] = [];
    for (const a of missing) {
      if (attempted >= maxStreams || (limits.deadlineMs !== undefined && Date.now() >= limits.deadlineMs)) break;
      attempted++;
      try {
        const stream = await source.fetchStreams(a.sourceId);
        if (stream) streams += await store.upsertStreams(userId, [toStreamInput(idBySource.get(a.sourceId)!, stream)]);
      } catch (e) {
        streamFailures.push(`${a.localDate} ${a.sport} : ${message(e)}`);
      }
    }
    const streamsPending = missing.length - attempted;
    upserted += streams;
    log(
      `Séries temporelles : ${streams} importées${streamFailures.length ? `, ${streamFailures.length} en échec` : ""}` +
        `${streamsPending ? `, ${streamsPending} au prochain passage` : ""}.`,
    );
    streamFailures.forEach((f) => log(`  ⚠︎ ${f}`));

    // 3. Bien-être (FC repos, VFC, sommeil)
    const wellness = await source.fetchWellness(from, to);
    upserted += await store.upsertWellness(
      userId,
      wellness.map((w) => ({
        date: w.date,
        resting_hr: w.restingHr,
        hrv_ms: w.hrvMs,
        sleep_s: w.sleepS,
        sleep_score: w.sleepScore,
        raw: w.raw as Json,
      })),
    );
    log(`Bien-être : ${wellness.length} jours.`);

    // 4. Liaisons automatiques recalculées (D28 à D30)
    const links = await store.relink(userId, from, to);
    log(`Liaisons prévu ↔ réalisé : ${links.created} créées, ${links.deleted} supprimées (manuelles intactes : ${links.manual}).`);

    await store.finishSyncRun(runId, { status: "success", upserted });
    return {
      from,
      to,
      received: activities.length,
      fresh: fresh.length,
      updated: updates.length,
      streams,
      streamFailures,
      streamsPending,
      wellnessDays: wellness.length,
      links,
      upserted,
    };
  } catch (e) {
    await store.finishSyncRun(runId, { status: "error", upserted, error: message(e) });
    throw e;
  }
}

/** Import des sorties téléphone (D32, D36). Idempotent (clé source + source_id). Ouvre et ferme une entrée sync_run. */
export async function importPhoneRuns(store: SyncStore, userId: string, file: PhoneRunFile, log: Log = () => {}): Promise<PhoneResult> {
  const runs = file.activities.map(phoneRunToActivity);
  if (runs.length !== file.count) throw new Error(`Fichier des sorties téléphone : ${runs.length} sorties pour count = ${file.count}`);
  if (runs.length === 0) return { total: 0, imported: 0, skipped: [], links: { created: 0, deleted: 0, manual: 0 } };

  const garmin = await store.getActivityStarts(userId, "garmin");
  const skipped = runs.filter((r) => garmin.some((g) => isSameRun(r.startTime, g.startTime)));
  const toImport = runs.filter((r) => !skipped.includes(r));

  const dates = runs.map((r) => r.localDate).sort();
  const runId = await store.startSyncRun(userId, "manual", dates[0], dates[dates.length - 1]);
  try {
    const rows = await store.upsertActivities(
      userId,
      toImport.map((r) => toActivityInput("manual", r)),
    );
    log(`Sorties téléphone : ${rows.length} importées sur ${runs.length}.`);
    if (skipped.length) log(`Sautées (départ à ± 30 min d'une activité Garmin) : ${skipped.length}`);
    const links = await store.relink(userId, dates[0], dates[dates.length - 1]);
    log(`Liaisons prévu ↔ réalisé : ${links.created} créées, ${links.deleted} supprimées (manuelles intactes : ${links.manual}).`);
    await store.finishSyncRun(runId, { status: "success", upserted: rows.length });
    return { total: runs.length, imported: rows.length, skipped, links };
  } catch (e) {
    await store.finishSyncRun(runId, { status: "error", upserted: 0, error: message(e) });
    throw e;
  }
}

export interface SyncAllResult {
  garmin: GarminResult | { error: string };
  phone: PhoneResult | { error: string };
  ok: boolean;
}

/**
 * Synchro complète (tâche planifiée et bouton) : Garmin puis sorties téléphone.
 * L'import téléphone a lieu même si Garmin échoue (montre en panne, D36) ; `ok` est faux si l'un des deux échoue.
 */
export async function syncAll(params: {
  store: SyncStore;
  source: DataSource;
  userId: string;
  today: string;
  phoneFile: PhoneRunFile;
  limits?: SyncLimits;
  log?: Log;
}): Promise<SyncAllResult> {
  const { store, source, userId, today, phoneFile, limits, log } = params;
  let garmin: SyncAllResult["garmin"];
  let phone: SyncAllResult["phone"];
  try {
    garmin = await syncGarmin(store, source, userId, syncWindowStart(today), today, limits, log);
  } catch (e) {
    garmin = { error: message(e) };
  }
  try {
    phone = await importPhoneRuns(store, userId, phoneFile, log);
  } catch (e) {
    phone = { error: message(e) };
  }
  return { garmin, phone, ok: !("error" in garmin) && !("error" in phone) };
}
