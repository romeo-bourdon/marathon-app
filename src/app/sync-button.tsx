"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { syncNowAction, type SyncState } from "./actions";

/** Bouton secondary « Synchroniser » + date de la dernière synchro réussie (caption) ; message après l'action. */
export function SyncButton({ lastSync }: { lastSync: string }) {
  const [state, action, pending] = useActionState<SyncState>(syncNowAction, { status: "idle" });
  return (
    <form action={action} className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-caption text-text-subtle" aria-live="polite">
        {pending ? "Synchronisation en cours…" : state.status === "idle" ? lastSync : `${state.message} ${lastSync}`}
      </p>
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Synchronisation…" : "Synchroniser"}
      </Button>
    </form>
  );
}
