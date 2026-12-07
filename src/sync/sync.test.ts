import { describe, expect, it } from "vitest";
import type { DataSource, NeutralActivity, NeutralStream, NeutralWellness } from "@/connectors/types";
import type { PhoneRunFile } from "@/connectors/phone-import";
import { importPhoneRuns, syncAll, syncGarmin, syncWindowStart, type SyncStore } from "./index";

// ── Doubles : source Garmin simulée et base en mémoire ────────────────────────

function activity(sourceId: string, startTime: string, extra: Partial<NeutralActivity> = {}): NeutralActivity {
  return {
    sourceId,
    startTime,
    localDate: startTime.slice(0, 10),
    sport: "running",
    distanceM: 10000,
    movingTimeS: 3000,
    elapsedTimeS: 3100,
    avgHr: 150,
    maxHr: 170,
    avgSpeedMps: 3.33,
    elevationGainM: 20,
    deviceRpe: 40,
    deviceFeel: 50,
    raw: {},
    ...extra,
  };
}

const stream: NeutralStream = { timeS: [0, 1], distanceM: [0, 3], hr: [140, 141], speedMps: [3, 3], altitudeM: [10, 10], cadence: [85, 86], lat: [null, null], lng: [null, null] };

function fakeSource(activities: NeutralActivity[], opts: { failStreams?: Set<string>; failActivities?: boolean } = {}) {
  const calls = { streams: [] as string[], knownPassed: null as Set<string> | null };
  const source: DataSource = {
    source: "garmin",
    async fetchActivities(_from, _to, options) {
      if (opts.failActivities) throw new Error("Garmin indisponible");
      calls.knownPassed = options?.knownSourceIds ?? null;
      return activities;
    },
    async fetchStreams(id) {
      calls.streams.push(id);
      if (opts.failStreams?.has(id)) throw new Error("FIT illisible");
      return stream;
    },
    async fetchWellness(): Promise<NeutralWellness[]> {
      return [{ date: "2026-12-06", restingHr: 48, hrvMs: 70, sleepS: 28000, sleepScore: 80, raw: {} }];
    },
  };
  return { source, calls };
}

function memoryStore(init: { activities?: { source: string; source_id: string; start_time: string }[]; streams?: string[] } = {}) {
  const activities = new Map<string, { id: string; source: string; source_id: string; start_time: string; row: Record<string, unknown> }>();
  let n = 0;
  for (const a of init.activities ?? []) activities.set(`${a.source}:${a.source_id}`, { id: `id-${a.source_id}`, ...a, row: {} });
  const streams = new Set(init.streams ?? []);
  const runs: { id: string; source: string; status: string; upserted?: number; error?: string }[] = [];
  const relinks: [string, string][] = [];
  const store: SyncStore = {
    async getActivitySourceIds(_u, source) {
      return new Set([...activities.values()].filter((a) => a.source === source).map((a) => a.source_id));
    },
    async getActivityStarts(_u, source) {
      return [...activities.values()].filter((a) => a.source === source).map((a) => ({ startTime: a.start_time, date: a.start_time.slice(0, 10) }));
    },
    async getStreamActivityIds(_u, ids) {
      return new Set(ids.filter((id) => streams.has(id)));
    },
    async upsertActivities(_u, rows) {
      return rows.map((r) => {
        const key = `${r.source}:${r.source_id}`;
        const existing = activities.get(key);
        const id = existing?.id ?? `new-${++n}`;
        activities.set(key, { id, source: r.source, source_id: r.source_id, start_time: r.start_time, row: { ...existing?.row, ...r } });
        return { id, source_id: r.source_id };
      });
    },
    async upsertStreams(_u, rows) {
      rows.forEach((r) => streams.add(r.activity_id));
      return rows.length;
    },
    async upsertWellness(_u, rows) {
      return rows.length;
    },
    async relink(_u, from, to) {
      relinks.push([from, to]);
      return { created: 1, deleted: 0, manual: 0 };
    },
    async startSyncRun(_u, source) {
      const id = `run-${runs.length + 1}`;
      runs.push({ id, source, status: "running" });
      return id;
    },
    async finishSyncRun(id, result) {
      Object.assign(runs.find((r) => r.id === id)!, result);
    },
  };
  return { store, activities, streams, runs, relinks };
}

const phoneFile = (runs: { id: string; start: string }[]): PhoneRunFile => ({
  count: runs.length,
  total_km: runs.length * 7,
  activities: runs.map((r) => ({
    strava_id: r.id,
    start_local: r.start,
    timezone: "Europe/Paris",
    sport: "running",
    distance_m: 7000,
    moving_time_s: 2100,
    elapsed_time_s: 2200,
    elevation_gain_m: null,
  })),
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("syncWindowStart", () => {
  it("relit toujours au moins les 14 derniers jours (D31)", () => {
    expect(syncWindowStart("2026-12-07")).toBe("2026-11-23");
    expect(syncWindowStart("2026-12-07", "2026-12-01")).toBe("2026-11-23");
    expect(syncWindowStart("2026-12-07", "2026-04-04")).toBe("2026-04-04");
  });
});

describe("syncGarmin", () => {
  it("insère les nouvelles activités, met à jour les connues sans toucher au ressenti montre, et trace sync_run", async () => {
    const db = memoryStore({ activities: [{ source: "garmin", source_id: "old", start_time: "2026-12-01T07:00:00Z" }], streams: ["id-old"] });
    const { source, calls } = fakeSource([activity("old", "2026-12-01T07:00:00Z"), activity("new", "2026-12-05T07:00:00Z")]);

    const r = await syncGarmin(db.store, source, "u1", "2026-11-23", "2026-12-07");

    expect(calls.knownPassed).toEqual(new Set(["old"]));
    expect(r).toMatchObject({ received: 2, fresh: 1, updated: 1, streams: 1, streamsPending: 0, wellnessDays: 1 });
    expect(db.activities.get("garmin:old")!.row).not.toHaveProperty("device_rpe");
    expect(db.activities.get("garmin:new")!.row).toMatchObject({ device_rpe: 40, device_feel: 50 });
    expect(calls.streams).toEqual(["new"]);
    expect(db.relinks).toEqual([["2026-11-23", "2026-12-07"]]);
    expect(db.runs).toEqual([{ id: "run-1", source: "garmin", status: "success", upserted: 2 + 1 + 1 }]);
  });

  it("plafonne les FIT par passage, les plus récents d'abord ; le reste est repris au passage suivant", async () => {
    const db = memoryStore();
    const list = [1, 2, 3, 4].map((d) => activity(`a${d}`, `2026-12-0${d}T07:00:00Z`));
    const first = fakeSource(list);
    const r1 = await syncGarmin(db.store, first.source, "u1", "2026-11-23", "2026-12-07", { maxStreams: 3 });
    expect(first.calls.streams).toEqual(["a4", "a3", "a2"]);
    expect(r1.streamsPending).toBe(1);

    const second = fakeSource(list);
    const r2 = await syncGarmin(db.store, second.source, "u1", "2026-11-23", "2026-12-07", { maxStreams: 3 });
    expect(second.calls.streams).toEqual(["a1"]);
    expect(r2).toMatchObject({ fresh: 0, streams: 1, streamsPending: 0 });
  });

  it("n'entame plus de FIT après l'heure limite", async () => {
    const db = memoryStore();
    const { source, calls } = fakeSource([activity("a", "2026-12-05T07:00:00Z")]);
    const r = await syncGarmin(db.store, source, "u1", "2026-11-23", "2026-12-07", { deadlineMs: Date.now() - 1 });
    expect(calls.streams).toEqual([]);
    expect(r.streamsPending).toBe(1);
  });

  it("un FIT en échec n'arrête pas la synchro", async () => {
    const db = memoryStore();
    const { source } = fakeSource([activity("bad", "2026-12-05T07:00:00Z"), activity("ok", "2026-12-04T07:00:00Z")], { failStreams: new Set(["bad"]) });
    const r = await syncGarmin(db.store, source, "u1", "2026-11-23", "2026-12-07");
    expect(r.streams).toBe(1);
    expect(r.streamFailures).toHaveLength(1);
    expect(db.runs[0].status).toBe("success");
  });

  it("ferme sync_run en erreur si la source échoue", async () => {
    const db = memoryStore();
    const { source } = fakeSource([], { failActivities: true });
    await expect(syncGarmin(db.store, source, "u1", "2026-11-23", "2026-12-07")).rejects.toThrow("Garmin indisponible");
    expect(db.runs).toEqual([{ id: "run-1", source: "garmin", status: "error", upserted: 0, error: "Garmin indisponible" }]);
  });
});

describe("importPhoneRuns", () => {
  it("importe les sorties, saute celles déjà enregistrées par Garmin (± 30 min), recalcule les liaisons sur toute la période", async () => {
    // 2026-12-02 08:00 à Paris = 07:00 UTC : la sortie Garmin de 07:10 UTC est la même.
    const db = memoryStore({ activities: [{ source: "garmin", source_id: "g", start_time: "2026-12-02T07:10:00Z" }] });
    const file = phoneFile([
      { id: "1", start: "2026-11-29T09:00:00" },
      { id: "2", start: "2026-12-02T08:00:00" },
      { id: "3", start: "2026-12-03T18:00:00" },
    ]);

    const r = await importPhoneRuns(db.store, "u1", file);

    expect(r.imported).toBe(2);
    expect(r.skipped.map((s) => s.sourceId)).toEqual(["strava:2"]);
    expect([...db.activities.keys()].filter((k) => k.startsWith("manual:"))).toEqual(["manual:strava:1", "manual:strava:3"]);
    expect(db.relinks).toEqual([["2026-11-29", "2026-12-03"]]);
    expect(db.runs).toEqual([{ id: "run-1", source: "manual", status: "success", upserted: 2 }]);
  });

  it("est idempotent", async () => {
    const db = memoryStore();
    const file = phoneFile([{ id: "1", start: "2026-11-29T09:00:00" }]);
    await importPhoneRuns(db.store, "u1", file);
    await importPhoneRuns(db.store, "u1", file);
    expect(db.activities.size).toBe(1);
  });

  it("refuse un fichier dont le compte ne correspond pas", async () => {
    const db = memoryStore();
    const file = { ...phoneFile([{ id: "1", start: "2026-11-29T09:00:00" }]), count: 2 };
    await expect(importPhoneRuns(db.store, "u1", file)).rejects.toThrow("count = 2");
  });
});

describe("syncAll", () => {
  it("synchronise Garmin sur 14 jours puis importe les sorties téléphone", async () => {
    const db = memoryStore();
    const { source } = fakeSource([activity("a", "2026-12-05T07:00:00Z")]);
    const r = await syncAll({ store: db.store, source, userId: "u1", today: "2026-12-07", phoneFile: phoneFile([{ id: "1", start: "2026-12-03T18:00:00" }]) });
    expect(r.ok).toBe(true);
    expect(r.garmin).toMatchObject({ from: "2026-11-23", to: "2026-12-07", fresh: 1 });
    expect(r.phone).toMatchObject({ imported: 1 });
    expect(db.runs.map((x) => [x.source, x.status])).toEqual([
      ["garmin", "success"],
      ["manual", "success"],
    ]);
  });

  it("importe quand même les sorties téléphone si Garmin échoue (montre en panne, D36)", async () => {
    const db = memoryStore();
    const { source } = fakeSource([], { failActivities: true });
    const r = await syncAll({ store: db.store, source, userId: "u1", today: "2026-12-07", phoneFile: phoneFile([{ id: "1", start: "2026-12-03T18:00:00" }]) });
    expect(r.ok).toBe(false);
    expect(r.garmin).toEqual({ error: "Garmin indisponible" });
    expect(r.phone).toMatchObject({ imported: 1 });
  });
});
