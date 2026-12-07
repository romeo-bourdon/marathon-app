// Implémentation réelle de SyncStore : db/repository (client admin, côté serveur uniquement) + db/relink.
import {
  finishSyncRun,
  getActivitySourceIds,
  getActivityStarts,
  getStreamActivityIds,
  startSyncRun,
  upsertActivities,
  upsertStreams,
  upsertWellness,
} from "@/db/repository";
import { relink } from "@/db/relink";
import type { SyncStore } from "./index";

export const supabaseSyncStore: SyncStore = {
  getActivitySourceIds,
  getActivityStarts,
  getStreamActivityIds,
  upsertActivities,
  upsertStreams,
  upsertWellness,
  relink,
  startSyncRun,
  finishSyncRun,
};
