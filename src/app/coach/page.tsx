import { Suspense } from "react";
import { connection } from "next/server";
import { AppNav } from "@/components/ui/app-nav";
import { coachModels } from "@/coach/model";
import { getPendingProposals, type PlanProposal } from "@/db/coach";
import { getCoachMessages } from "@/db/science";
import { todayInParis } from "@/lib/dates";
import { formatDate, formatDistance, formatPaceRangeValue } from "@/lib/format";
import { TYPE_LABELS } from "@/planner/plan";
import type { SessionContent } from "@/planner/proposal";
import { clearCoachAction } from "./actions";
import { Chat } from "./chat";
import { Proposals } from "./proposals";

/** /coach, ou /coach?q=<question> : question pré-remplie depuis un autre écran, jamais envoyée toute seule. */
export default function CoachPage({ searchParams }: PageProps<"/coach">) {
  return (
    <>
      <AppNav current="/coach" />
      <main className="mx-auto flex w-full max-w-content flex-col gap-4 px-page-x pt-6 pb-28 lg:pt-8 lg:pb-12">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-title-lg text-text">Coach</h1>
            <p className="text-caption text-text-subtle">IA nourrie par les calculs de l&apos;app. Elle propose, tu décides. Pas un avis médical.</p>
          </div>
          <form action={clearCoachAction}>
            <button type="submit" className="focus-ring min-h-(--touch-min) rounded-md px-2 text-caption text-text-subtle hover:text-text">
              Effacer
            </button>
          </form>
        </div>
        <Suspense fallback={<p className="text-body-sm text-text-muted">Chargement…</p>}>
          <Conversation searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

const line = (c: SessionContent) =>
  `${formatDate(c.date)} · ${c.title} (${TYPE_LABELS[c.type]}) · ${formatDistance(c.distanceKm * 1000)} · ${formatPaceRangeValue(c.pace)} /km · FC ${c.hr.min}–${c.hr.max}`;

const toItem = (p: PlanProposal) => ({ id: p.id, reason: p.reason, before: line(p.before), after: line(p.after), details: p.after.details });

async function Conversation({ searchParams }: { searchParams: PageProps<"/coach">["searchParams"] }) {
  await connection();
  const [{ q }, messages, proposals] = await Promise.all([searchParams, getCoachMessages(40), getPendingProposals(todayInParis())]);
  return (
    <>
      <Proposals items={proposals.map(toItem)} />
      <Chat
        // Repart de l'historique enregistré après « Effacer ».
        key={messages.length === 0 ? "vide" : "chat"}
        initial={messages.map((m) => ({ role: m.role, content: m.content }))}
        configured={coachModels().length > 0}
        question={typeof q === "string" ? q.slice(0, 500) : ""}
      />
    </>
  );
}
