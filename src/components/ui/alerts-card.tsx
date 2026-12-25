import type { Alert, AlertLevel } from "@/engine/science/alerts";
import type { Light } from "@/engine/science/readiness";
import { Card } from "./card";
import { Chip } from "./chip";
import type { Tone } from "./tone";

/** Feu du score de forme → mot + ton (jamais la couleur seule). */
export const LIGHT_STATUS: Record<Light, { word: string; tone: Tone }> = {
  vert: { word: "Dans ta normale", tone: "good" },
  orange: { word: "Sous ta normale", tone: "warn" },
  rouge: { word: "Prudence", tone: "alert" },
};

const LEVEL: Record<AlertLevel, { word: string; tone: "alert" | "warn" | "info" }> = {
  urgent: { word: "Urgent", tone: "alert" },
  fort: { word: "Important", tone: "alert" },
  attention: { word: "Attention", tone: "warn" },
  info: { word: "Info", tone: "info" },
};

/** Alertes A1–A8 calculées par engine/science/alerts (la carte ne décide d'aucun seuil). */
export function AlertsCard({ alerts }: { alerts: Alert[] }) {
  return (
    <Card label="Alertes" badge={<span className="shrink-0 whitespace-nowrap text-caption text-text-subtle">pas un avis médical</span>}>
      <ul className="flex flex-col divide-y divide-line">
        {alerts.map((a) => (
          <li key={a.code} className="flex flex-col gap-1 pt-3.5 first:pt-0 not-last:pb-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone={LEVEL[a.level].tone}>{LEVEL[a.level].word}</Chip>
              <span className="min-w-0 text-body font-semibold text-text">{a.title}</span>
            </div>
            <p className="text-body-sm text-text-muted">{a.message}</p>
            <p className="text-caption text-text-subtle">Source : {a.source}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
