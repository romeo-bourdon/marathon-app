// Modification du plan proposée par le coach (D07, D44) : règles fixes, pures et testées.
// Le modèle de langage propose ; ce module accepte, borne ou refuse, et déduit allure et FC des zones de l'athlète (D04).

import { addDays, mondayOf } from "@/lib/dates";
import type { Range, Session, SessionType, TrainingZones } from "@/planner/types";

export interface ProposalInput {
  sessionDate: string;
  newDate?: string | null;
  type?: string | null;
  distanceKm?: number | null;
  title?: string | null;
  details?: string | null;
  reason: string;
}

/** Contenu d'une séance avant ou après modification (stocké dans plan_change). */
export interface SessionContent {
  date: string;
  type: SessionType;
  title: string;
  details: string;
  distanceKm: number;
  pace: Range;
  hr: Range;
}

export type ProposalResult = { ok: true; sessionId: string; before: SessionContent; after: SessionContent } | { ok: false; error: string };

/** Hausse maximale de distance qu'une proposition peut demander par rapport au plan. */
export const MAX_DISTANCE_INCREASE = 0.2;
export const MIN_DISTANCE_KM = 2;

/** Du plus facile au plus dur : sert à refuser un durcissement quand une douleur est signalée. */
const HARDNESS: Record<SessionType, number> = { recup: 0, ef: 1, "sortie-longue": 2, allure: 3, seuil: 4, fractionne: 5, course: 6 };

export function sessionContent(s: Session): SessionContent {
  return { date: s.date, type: s.type, title: s.title, details: s.details, distanceKm: s.distanceKm, pace: s.targetPace, hr: s.targetHr };
}

export function buildProposal(p: ProposalInput, sessions: Session[], zones: TrainingZones, today: string, painAlert: boolean): ProposalResult {
  const no = (error: string): ProposalResult => ({ ok: false, error });
  const s = sessions.find((x) => x.date === p.sessionDate);
  if (!s) return no(`Aucune séance prévue le ${p.sessionDate}.`);
  if (s.date < today || s.status === "done" || s.status === "skipped") return no("Cette séance est passée ou déjà faite : elle ne peut plus être modifiée.");
  if (s.type === "course") return no("La course objectif ne se modifie pas ici.");

  const type = (p.type ?? s.type) as SessionType;
  if (!(type in HARDNESS) || type === "course") return no(`Type de séance inconnu : ${p.type}.`);

  const date = p.newDate ?? s.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) return no("La nouvelle date doit être aujourd'hui ou plus tard.");
  const monday = mondayOf(s.date);
  if (date < monday || date > addDays(monday, 6)) return no("Une séance déplacée reste dans sa semaine (D30).");
  if (date !== s.date && sessions.some((x) => x.date === date)) return no(`Une autre séance est déjà prévue le ${date}.`);

  const distanceKm = Math.round((p.distanceKm ?? s.distanceKm) * 10) / 10;
  if (!Number.isFinite(distanceKm) || distanceKm < MIN_DISTANCE_KM) return no(`Distance minimale : ${MIN_DISTANCE_KM} km.`);
  if (distanceKm > s.distanceKm * (1 + MAX_DISTANCE_INCREASE)) return no(`Hausse trop forte : au plus +${MAX_DISTANCE_INCREASE * 100} % par rapport aux ${s.distanceKm} km prévus.`);
  if (painAlert && (distanceKm > s.distanceKm || HARDNESS[type] > HARDNESS[s.type])) return no("Une douleur est signalée : seul un allègement peut être proposé.");

  const before = sessionContent(s);
  const typeChanged = type !== s.type;
  const after: SessionContent = {
    date,
    type,
    title: p.title?.trim().slice(0, 80) || s.title,
    details: p.details?.trim().slice(0, 500) || s.details,
    distanceKm,
    pace: typeChanged ? zones[type].pace : s.targetPace,
    hr: typeChanged ? zones[type].hr : s.targetHr,
  };
  const keys = Object.keys(before) as (keyof SessionContent)[];
  if (keys.every((k) => JSON.stringify(before[k]) === JSON.stringify(after[k]))) return no("La proposition ne change rien à la séance.");
  return { ok: true, sessionId: s.id, before, after };
}
