import { Suspense } from "react";
import { connection } from "next/server";
import { AppNav } from "@/components/ui/app-nav";
import { getCoachMessages } from "@/db/science";
import { clearCoachAction } from "./actions";
import { Chat } from "./chat";

export default function CoachPage() {
  return (
    <>
      <AppNav current="/coach" />
      <main className="mx-auto flex w-full max-w-content flex-col gap-4 px-page-x pt-6 pb-28 lg:pt-8 lg:pb-12">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-title-lg text-text">Coach</h1>
            <p className="text-caption text-text-subtle">IA gratuite (Gemini), nourrie par les calculs de l&apos;app. Pas un avis médical.</p>
          </div>
          <form action={clearCoachAction}>
            <button type="submit" className="focus-ring rounded-md px-2 py-1 text-caption text-text-subtle hover:text-text">
              Effacer
            </button>
          </form>
        </div>
        <Suspense fallback={<p className="text-body-sm text-text-muted">Chargement…</p>}>
          <History />
        </Suspense>
      </main>
    </>
  );
}

async function History() {
  await connection();
  const messages = await getCoachMessages(40);
  const configured = Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GROQ_API_KEY);
  return <Chat initial={messages.map((m) => ({ role: m.role, content: m.content }))} configured={configured} />;
}
