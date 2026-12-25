"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RichText } from "@/components/ui/rich-text";
import { analyseSessionAction } from "./actions";

/** Analyse du coach (D20) : texte enregistré, relancé à la demande (par exemple après avoir rempli le journal). */
export function Analysis({ activityId, content, date }: { activityId: string; content: string | null; date: string | null }) {
  const [state, action, pending] = useActionState(analyseSessionAction, null);
  return (
    <Card label="Analyse du coach" badge={date ? <span className="text-caption text-text-subtle">{date}</span> : undefined}>
      <div className="text-body-sm text-text" aria-live="polite">
        {content ? (
          <RichText text={content} />
        ) : (
          <p className="text-text-muted">Prévu contre réalisé, intensité, et une consigne pour la suite. Ajoute ton ressenti avant : l&apos;analyse sera meilleure.</p>
        )}
      </div>
      <form action={action} className="mt-4">
        <input type="hidden" name="activity" value={activityId} />
        <Button type="submit" variant="secondary" block disabled={pending}>
          {pending ? "Analyse en cours…" : content ? "Refaire l'analyse" : "Analyser cette séance"}
        </Button>
      </form>
      {state && (
        <p role="alert" className="mt-3 text-body-sm text-alert">
          {state.error}
        </p>
      )}
    </Card>
  );
}
