"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { RichText } from "@/components/ui/rich-text";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = ["Que faire aujourd'hui ?", "Analyse ma semaine", "Explique mon score de forme", "Où en est ma prédiction marathon ?", "Adapte ma prochaine séance si besoin"];

export function Chat({ initial, configured, question, children }: { initial: Msg[]; configured: boolean; question: string; children?: ReactNode }) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [input, setInput] = useState(question);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Clavier iOS (Safari / PWA) : visualViewport rétrécit sans réduire 100dvh, on ajuste la hauteur du shell.
  useEffect(() => {
    const vv = window.visualViewport;
    const shell = rootRef.current?.closest<HTMLElement>("[data-coach-shell]");
    if (!vv || !shell) return;

    const update = () => {
      const isMobile = window.innerWidth < 1024;
      const kbHeight = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      if (isMobile && kbHeight > 80) {
        const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-height")) || 56;
        shell.style.height = `${Math.max(220, Math.round(vv.height - headerH))}px`;
        window.scrollTo(0, 0);
      } else {
        shell.style.height = "";
      }
    };

    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    update();
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      shell.style.height = "";
    };
  }, []);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setInput("");
    setMessages((m) => [...m, { role: "user", content: message }, { role: "assistant", content: "" }]);
    try {
      const res = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) });
      if (!res.body) throw new Error(await res.text());
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: copy[copy.length - 1].content + chunk };
          return copy;
        });
        endRef.current?.scrollIntoView({ block: "end" });
      }
    } catch (e) {
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = { role: "assistant", content: `Erreur : ${String(e)}` };
        return copy;
      });
    } finally {
      setBusy(false);
      // Une proposition de modification a pu être créée : la page la recharge.
      router.refresh();
      endRef.current?.scrollIntoView({ block: "end" });
    }
  }

  return (
    <div ref={rootRef} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-3">
          {/* Propositions à valider : dans la zone qui défile, pour ne jamais cacher la saisie. */}
        {children}
        {!configured && (
          <p className="shrink-0 rounded-md bg-warn-soft p-3.5 text-body-sm text-text">
            Le coach n&apos;a pas encore de clé. Crée une clé gratuite sur aistudio.google.com (Get API key), puis ajoute-la dans Vercel → Settings → Environment
            Variables sous le nom <code className="break-all">GOOGLE_GENERATIVE_AI_API_KEY</code>, et redéploie. Ne la colle jamais dans un chat.
          </p>
        )}
        <ol className="flex flex-col gap-3">
          {messages.length === 0 && (
            <li className="text-body-sm text-text-muted">
              Pose ta question : le coach voit ta forme, tes alertes, ta charge, ta prédiction, tes 14 derniers jours et ton plan.
            </li>
          )}
          {messages.map((m, i) => (
            <li
              key={i}
              className={`max-w-[92%] break-words rounded-lg px-3.5 py-2.5 text-body-sm ${
                m.role === "user" ? "self-end bg-accent-ink text-on-accent" : "self-start bg-surface-raised text-text"
              }`}
            >
              {m.content ? <RichText text={m.content} /> : <span className="animate-pulse text-text-subtle">Le coach réfléchit…</span>}
            </li>
          ))}
        </ol>
        <div ref={endRef} />
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => send(s)}
              className="focus-ring inline-flex min-h-(--touch-min) items-center rounded-pill border-(length:--border-hairline) border-line bg-surface px-4 py-2 text-left text-body-sm text-text-muted transition-colors duration-(--motion-fast) ease-out hover:border-line-strong hover:text-text disabled:cursor-not-allowed disabled:bg-surface-raised disabled:text-text-subtle motion-reduce:transition-none"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="shrink-0 border-t-(length:--border-hairline) border-line bg-bg py-2.5 lg:py-4"
      >
        <div className="flex items-end gap-2 rounded-lg border-(length:--border-hairline) border-line bg-surface p-2 shadow-card">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={() => {
              requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "end" }));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            placeholder="Écris au coach…"
            aria-label="Message au coach"
            className="focus-ring min-h-(--touch-min) max-h-32 flex-1 resize-none rounded-md border-(length:--border-hairline) border-line-strong bg-surface-raised px-3.5 py-2.5 text-body text-text placeholder:text-text-subtle"
          />
          <Button type="submit" disabled={busy || !input.trim()} className="shrink-0">
            Envoyer
          </Button>
        </div>
      </form>
    </div>
  );
}
