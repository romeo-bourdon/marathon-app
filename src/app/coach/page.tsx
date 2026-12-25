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
      <main
        data-coach-shell
        className="mx-auto flex h-[calc(100dvh-var(--header-height)-var(--nav-height)-env(safe-area-inset-bottom))] w-full max-w-content flex-col overflow-hidden px-page-x pt-4 lg:h-[calc(100dvh-var(--header-height))] lg:pt-6"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 pb-3">
          <div className="min-w-0">
            <h1 className="font-display text-title-lg text-text">Coach</h1>
            <p className="text-caption text-text-subtle">IA nourrie par les calculs de l&apos;app. Elle propose, tu décides. Pas un avis médical.</p>
          </div>
          <form action={clearCoachAction} className="shrink-0">
            <button
              type="submit"
              className="focus-ring -mr-2 inline-flex min-h-(--touch-min) min-w-(--touch-min) items-center justify-center rounded-ctl px-3 text-body-sm font-semibold text-text-subtle transition-colors duration-(--motion-fast) ease-out hover:bg-surface-raised hover:text-text motion-reduce:transition-none"
            >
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
    <Chat
        // Repart de l'historique enregistré après « Effacer ».
        key={messages.length === 0 ? "vide" : "chat"}
        initial={messages.map((m) => ({ role: m.role, content: m.content }))}
        configured={coachModels().length > 0}
        question={typeof q === "string" ? q.slice(0, 500) : ""}
      >
        <Proposals items={proposals.map(toItem)} />
      </Chat>
  );
}
