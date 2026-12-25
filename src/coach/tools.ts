// Outils du coach (ARCHITECTURE §3) : une lecture détaillée, et une proposition toujours validée par Roméo (D07, D44).
import { jsonSchema, tool } from "ai";
import type { CoachData } from "@/coach/load";
import { sessionFacts } from "@/coach/session";
import { addProposal, getZones } from "@/db/coach";
import { getActivities, getActivityDetail } from "@/db/repository";
import { buildProposal, type ProposalInput } from "@/planner/proposal";

/** Alertes de douleur (SCIENCE §7) : elles interdisent tout durcissement du plan. */
const PAIN_CODES = new Set(["A1", "A2", "A3", "A4", "A5"]);

export function coachTools(data: CoachData, onProposal: () => void) {
  return {
    detail_seance: tool({
      description: "Lit le détail calculé des activités d'une date : tours km par km, FC, dérive, journal. À utiliser pour toute question sur une séance passée précise.",
      inputSchema: jsonSchema<{ date: string }>({
        type: "object",
        properties: { date: { type: "string", description: "Date AAAA-MM-JJ" } },
        required: ["date"],
        additionalProperties: false,
      }),
      execute: async ({ date }) => {
        const ids = (await getActivities()).filter((a) => a.date === date).map((a) => a.id);
        if (ids.length === 0) return `Aucune activité enregistrée le ${date}.`;
        const details = await Promise.all(ids.slice(0, 4).map(getActivityDetail));
        return details
          .flatMap((d) => (d ? [sessionFacts(d, data.sessions.find((s) => s.activityIds?.includes(d.activity.id)), data.params)] : []))
          .join("\n\n");
      },
    }),
    proposer_modification: tool({
      description:
        "Propose de modifier UNE séance à venir du plan (alléger, raccourcir, changer le type, déplacer dans la même semaine). La proposition s'affiche à Roméo, qui l'accepte ou la refuse : elle n'est pas appliquée. Les allures et la FC sont déduites du type par l'app.",
      inputSchema: jsonSchema<ProposalInput>({
        type: "object",
        properties: {
          sessionDate: { type: "string", description: "Date AAAA-MM-JJ de la séance prévue à modifier" },
          newDate: { type: "string", description: "Nouvelle date AAAA-MM-JJ, seulement si la séance est déplacée" },
          type: { type: "string", enum: ["recup", "ef", "sortie-longue", "allure", "seuil", "fractionne"] },
          distanceKm: { type: "number", description: "Nouvelle distance totale en km" },
          title: { type: "string" },
          details: { type: "string", description: "Consigne de la séance modifiée" },
          reason: { type: "string", description: "Pourquoi, en une phrase, à partir des données" },
        },
        required: ["sessionDate", "reason"],
        additionalProperties: false,
      }),
      execute: async (input) => {
        const painAlert = data.snapshot.alerts.some((a) => PAIN_CODES.has(a.code));
        const r = buildProposal(input, data.sessions, await getZones(), data.today, painAlert);
        if (!r.ok) return `Proposition refusée par les règles de l'app : ${r.error}`;
        await addProposal(r.sessionId, r.before, r.after, input.reason);
        onProposal();
        return "Proposition affichée à Roméo, en attente de sa validation. Elle n'est PAS encore appliquée.";
      },
    }),
  };
}
