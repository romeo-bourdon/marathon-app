import { describe, expect, it } from "vitest";
import { ZONES } from "@/db/seed/reference";
import type { Session } from "@/planner/types";
import { buildProposal } from "./proposal";

const today = "2027-01-06"; // mercredi
const s = (date: string, type: Session["type"], distanceKm: number, status: Session["status"] = "upcoming") =>
  ({ id: date, date, week: 16, phase: "construction", type, title: "Séance", details: "Détails", distanceKm, targetPace: ZONES[type].pace, targetHr: ZONES[type].hr, status }) as Session;
const sessions = [s("2027-01-05", "seuil", 10, "done"), s("2027-01-08", "seuil", 10), s("2027-01-10", "sortie-longue", 20)];
const run = (p: object, pain = false) => buildProposal({ sessionDate: "2027-01-08", reason: "fatigue", ...p }, sessions, ZONES, today, pain);

describe("buildProposal", () => {
  it("allège : allure et FC viennent des zones, pas du modèle", () => {
    const r = run({ type: "ef", distanceKm: 6 });
    expect(r).toMatchObject({ ok: true, sessionId: "2027-01-08", after: { type: "ef", distanceKm: 6, pace: ZONES.ef.pace, hr: ZONES.ef.hr }, before: { type: "seuil", distanceKm: 10 } });
  });
  it("refuse passé, distance excessive, autre semaine, date prise, type inconnu, sans changement", () => {
    expect(run({ sessionDate: "2027-01-05" }).ok).toBe(false);
    expect(run({ distanceKm: 12 }).ok).toBe(true);
    expect(run({ distanceKm: 12.5 }).ok).toBe(false);
    expect(run({ newDate: "2027-01-11" }).ok).toBe(false);
    expect(run({ newDate: "2027-01-10" }).ok).toBe(false);
    expect(run({ newDate: "2027-01-09" }).ok).toBe(true);
    expect(run({ type: "course" }).ok).toBe(false);
    expect(run({}).ok).toBe(false);
  });
  it("douleur signalée : seul un allègement passe", () => {
    expect(run({ distanceKm: 11 }, true).ok).toBe(false);
    expect(run({ type: "fractionne" }, true).ok).toBe(false);
    expect(run({ type: "recup", distanceKm: 5 }, true).ok).toBe(true);
  });
});
