import type { ReactNode } from "react";

function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
  );
}

/** Texte du coach : paragraphes, titres, puces et **gras** seulement. Aucun HTML injecté, le reste s'affiche tel quel. */
export function RichText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      {text.split("\n").map((raw, i) => {
        const l = raw.trim();
        if (!l) return null;
        const bullet = /^[-*•]\s+(.*)$/.exec(l);
        if (bullet) {
          return (
            <p key={i} className="flex gap-2">
              <span aria-hidden="true">•</span>
              <span>{inline(bullet[1])}</span>
            </p>
          );
        }
        const heading = /^#{1,4}\s+(.*)$/.exec(l);
        return <p key={i} className={heading ? "mt-1 font-semibold" : ""}>{inline(heading ? heading[1].replace(/\*\*/g, "") : l)}</p>;
      })}
    </div>
  );
}
