"use client";

import { useRef, useState, type ReactNode } from "react";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = ["Que faire aujourd'hui ?", "Analyse ma semaine", "Explique mon score de forme", "Où en est ma prédiction marathon ?"];

/** Gras **texte** et listes simples : le reste reste du texte brut (pas de HTML injecté). */
function renderText(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
  );
}

export function Chat({ initial, configured }: { initial: Msg[]; configured: boolean }) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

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
      endRef.current?.scrollIntoView({ block: "end" });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {!configured && (
        <p className="rounded-md bg-warn-soft p-3.5 text-body-sm text-text">
          Le coach n&apos;a pas encore de clé. Crée une clé gratuite sur aistudio.google.com (Get API key), puis ajoute-la dans Vercel → Settings → Environment
          Variables sous le nom <code>GOOGLE_GENERATIVE_AI_API_KEY</code>, et redéploie. Ne la colle jamais dans un chat.
        </p>
      )}
      <ol className="flex flex-col gap-3">
        {messages.length === 0 && <li className="text-body-sm text-text-muted">Pose ta question : le coach voit ta forme, tes alertes, ta charge, ta prédiction, tes 14 derniers jours et ton plan.</li>}
        {messages.map((m, i) => (
          <li
            key={i}
            className={`max-w-[92%] whitespace-pre-wrap rounded-lg px-3.5 py-2.5 text-body-sm ${
              m.role === "user" ? "self-end bg-accent-ink text-on-accent" : "self-start bg-surface-raised text-text"
            }`}
          >
            {m.content ? renderText(m.content) : <span className="animate-pulse text-text-subtle">Le coach réfléchit…</span>}
          </li>
        ))}
      </ol>
      <div ref={endRef} />
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" disabled={busy} onClick={() => send(s)} className="focus-ring rounded-full border-(length:--border-hairline) border-line px-3 py-1.5 text-caption text-text-muted hover:text-text disabled:opacity-50">
            {s}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="sticky bottom-[calc(var(--nav-height)+env(safe-area-inset-bottom)+0.5rem)] flex gap-2 rounded-lg bg-surface p-1.5 shadow-sm lg:bottom-4"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
          rows={2}
          placeholder="Écris au coach…"
          aria-label="Message au coach"
          className="min-h-(--touch-min) flex-1 resize-none rounded-md border-(length:--border-hairline) border-line bg-surface-raised p-2.5 text-body text-text"
        />
        <button type="submit" disabled={busy || !input.trim()} className="focus-ring min-h-(--touch-min) rounded-md bg-accent-ink px-4 text-button text-on-accent disabled:opacity-50">
          Envoyer
        </button>
      </form>
    </div>
  );
}
