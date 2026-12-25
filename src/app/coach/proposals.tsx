"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { decideProposalAction } from "./actions";

export interface ProposalItem {
  id: string;
  reason: string;
  /** Lignes déjà formatées : avant et après. */
  before: string;
  after: string;
  details: string;
}

/** Modifications du plan proposées par le coach : rien ne change sans l'accord de Roméo (D07). */
export function Proposals({ items }: { items: ProposalItem[] }) {
  const [state, action, pending] = useActionState(decideProposalAction, null);
  if (items.length === 0 && !state) return null;
  return (
    <div className="flex flex-col gap-3">
      {state && (
        <p role="status" className="text-body-sm font-semibold text-text">
          {state.message}
        </p>
      )}
      {items.map((p) => (
        <Card key={p.id} label="Modification proposée" badge={<Chip tone="info">À valider</Chip>}>
          <dl className="flex flex-col gap-2 text-body-sm">
            <div>
              <dt className="text-caption text-text-subtle">Au plan</dt>
              <dd className="text-text-muted">{p.before}</dd>
            </div>
            <div>
              <dt className="text-caption text-text-subtle">Proposé</dt>
              <dd className="text-body font-semibold text-text">{p.after}</dd>
              <dd className="text-text-muted">{p.details}</dd>
            </div>
          </dl>
          <p className="mt-3 rounded-md bg-surface-raised p-3.5 text-body-sm text-text-muted">{p.reason}</p>
          <form action={action} className="mt-4 grid grid-cols-2 gap-3">
            <input type="hidden" name="id" value={p.id} />
            <Button type="submit" name="decision" value="refuse" variant="secondary" disabled={pending}>
              Garder le plan
            </Button>
            <Button type="submit" name="decision" value="accept" disabled={pending}>
              Accepter
            </Button>
          </form>
        </Card>
      ))}
    </div>
  );
}
