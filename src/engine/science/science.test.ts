import { describe, expect, it } from "vitest";
import { DEFAULT_SCIENCE_PARAMS as P, withParams } from "./params";
import { acwr, calibrateLoad, dailyLoads, monotony, pmc, rtssApprox, sessionLoad, srpe, trimp } from "./load";
import { readiness, type CheckinDay, type WellnessNight } from "./readiness";
import {
  MARATHON_M,
  predictionWindow,
  raceTimeFromVdot,
  riegel,
  tanda,
  tandaInputs,
  vdotFromRace,
  volumeNeededForTarget,
} from "./predict";
import { cadenceSpm, decoupling, easyCap, easyRunCheck, frielZones, karvonen, zonesPctMax } from "./stream";
import { alerts } from "./alerts";
import { addDays } from "./stats";

const P185 = withParams({ athlete: { hrMax: 185 } });

describe("params", () => {
  it("FC max par défaut = 190 (D42) et surcharge profonde", () => {
    expect(P.athlete.hrMax).toBe(190);
    const q = withParams({ pmc: { ctlDays: 28 } });
    expect(q.pmc.ctlDays).toBe(28);
    expect(q.pmc.atlDays).toBe(7);
    expect(P.pmc.ctlDays).toBe(42);
  });
});

describe("charge", () => {
  it("sRPE : 87 min × 4 = 348 UA (Haddad 2017) ; jamais 0 sans RPE", () => {
    expect(srpe(4, 87 * 60)).toBe(348);
    expect(srpe(3, 3600)).toBe(180);
    expect(srpe(null, 3600)).toBeNull();
  });

  it("TRIMP : 60 min à 145 bpm, repos 50, FCmax 185 ≈ 104 (SCIENCE §1)", () => {
    const t = Array.from({ length: 3601 }, (_, i) => i);
    const r = trimp(t, t.map(() => 145), 50, P185);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeCloseTo(104, 0);
  });

  it("TRIMP : null si FC couvre moins de 80 %", () => {
    const t = Array.from({ length: 1001 }, (_, i) => i);
    const r = trimp(t, t.map((i) => (i < 500 ? 140 : null)), 50);
    expect(r.value).toBeNull();
  });

  it("rTSS approché : 60 min à 5:00/km ≈ 68", () => {
    expect(rtssApprox(12_000, 3600)).toBeCloseTo(67.8, 0);
  });

  it("chaîne de repli : sRPE > TRIMP imputé > défaut par type", () => {
    const hist = Array.from({ length: 25 }, (_, i) => ({ date: addDays("2026-10-01", i), durationS: 3600, rpe: 3 + (i % 3), trimp: 80 + 20 * (i % 3) }));
    const cal = calibrateLoad(hist);
    expect(cal.trimpToSrpe).not.toBeNull();
    expect(sessionLoad({ date: "x", durationS: 3600, rpe: 5 }, cal).source).toBe("srpe");
    const imp = sessionLoad({ date: "x", durationS: 3600, trimp: 100 }, cal);
    expect(imp.source).toBe("trimp_imputed");
    expect(imp.load).toBe(240);
    expect(sessionLoad({ date: "x", durationS: 3600, kind: "fractionne" }, { trimpToSrpe: null, rtssToSrpe: null })).toEqual({ load: 480, source: "default" });
  });

  it("série quotidienne continue : repos = 0", () => {
    const s = dailyLoads([{ date: "2026-12-02", durationS: 3600, rpe: 3 }], "2026-12-01", "2026-12-03");
    expect(s.map((d) => d.load)).toEqual([0, 180, 0]);
  });

  it("PMC : α = 1 − e^(−1/τ), TSB du matin = valeurs de la veille", () => {
    const pts = pmc([{ date: "a", load: 100 }, { date: "b", load: 0 }]);
    expect(pts[0].tsb).toBe(0);
    expect(pts[0].ctl).toBeCloseTo(100 * (1 - Math.exp(-1 / 42)), 1);
    expect(pts[0].atl).toBeCloseTo(13.3, 1);
    expect(pts[1].tsb).toBeCloseTo(pts[0].ctl - pts[0].atl, 0);
    expect(acwr(pts[0])).toBeCloseTo(5.54, 1);
  });

  it("monotonie (sd population) : semaine type → 1,23 et strain ≈ 1 520 ; sd = 0 → null", () => {
    const m = monotony([0, 180, 330, 150, 0, 160, 420]);
    expect(m.monotony).toBeCloseTo(1.23, 2);
    expect(m.strain).toBeGreaterThan(1500);
    expect(m.strain).toBeLessThan(1540);
    expect(monotony([100, 100, 100]).monotony).toBeNull();
  });
});

describe("prédiction", () => {
  const tenK = 39 * 60 + 57;
  it("Riegel 1,06 sur 10 km en 39:57 ≈ 3:03:46", () => {
    expect(riegel(tenK, 10_000, MARATHON_M, 1.06)).toBeCloseTo(3 * 3600 + 3 * 60 + 46, -1);
  });
  it("VDOT 52,0 et marathon équivalent ≈ 3:04:24", () => {
    const v = vdotFromRace(10_000, tenK);
    expect(v).toBeCloseTo(52.0, 0);
    expect(raceTimeFromVdot(v, MARATHON_M)).toBeCloseTo(3 * 3600 + 4 * 60 + 24, -2);
    expect(vdotFromRace(MARATHON_M, 3.5 * 3600)).toBeCloseTo(44.6, 0);
  });
  it("Tanda : K = 45, P = 320 s/km ≈ 3:33:21 dans le domaine ; K = 30 hors domaine", () => {
    const t = tanda(45, 320);
    expect(t.timeS).toBeCloseTo(3 * 3600 + 33 * 60 + 21, -1);
    expect(t.inDomain).toBe(true);
    expect(tanda(30, 320).inDomain).toBe(false);
  });
  it("volume nécessaire pour 3:30 à P = 5:16 ≈ 50 km/sem", () => {
    expect(volumeNeededForTarget(3.5 * 3600, 316)!).toBeGreaterThan(45);
    expect(volumeNeededForTarget(3.5 * 3600, 316)!).toBeLessThan(55);
  });
  it("fenêtre : pas de centre hors domaine, borne prudente élargie si sortie longue < 30 km", () => {
    const w1 = predictionWindow({ race: { distanceM: 10_000, timeS: tenK }, K: 25, P: 320, longestRunKm: 22, targetS: 12600 });
    expect(w1.centerS).toBeNull();
    expect(w1.notes.length).toBe(1);
    const w2 = predictionWindow({ race: { distanceM: 10_000, timeS: tenK }, K: 50, P: 320, longestRunKm: 22, targetS: 12600 });
    expect(w2.centerS).not.toBeNull();
    expect(w2.prudentS! - w2.centerS!).toBeCloseTo(5.77 * 42.195 + 360, 0);
    expect(w2.optimisticS).toBeLessThan(w2.centerS!);
  });
  it("K et P : marche exclue, P pondéré par la distance", () => {
    const r = tandaInputs(
      [
        { date: "2026-12-01", distanceM: 10_000, movingS: 3000 },
        { date: "2026-12-02", distanceM: 4_000, movingS: 4000 }, // marche
      ],
      "2026-12-07",
    );
    expect(r.K).toBeCloseTo(10 / 8, 5);
    expect(r.P).toBe(300);
  });
});

describe("flux", () => {
  it("zones : Karvonen, %FCmax, Friel", () => {
    expect(karvonen(50, 185, 0.7)).toBe(145);
    expect(zonesPctMax(190)[0]).toEqual({ name: "Z1", min: 114, max: 132 });
    expect(frielZones(166)[1].min).toBe(141);
    expect(easyCap()).toBe(148);
  });
  it("footing facile : part du temps sous le plafond, après 10 min", () => {
    const t = Array.from({ length: 3601 }, (_, i) => i);
    const r = easyRunCheck({ timeS: t, hr: t.map((i) => (i < 2400 ? 140 : 160)) })!;
    expect(r.isEasy).toBe(false);
    expect(r.shareUnder).toBeCloseTo(0.6, 1);
  });
  it("découplage ≈ 6,9 % (4:55 à 142 puis 5:00 à 150)", () => {
    const t = Array.from({ length: 4201 }, (_, i) => i);
    const mid = 600 + 1800;
    const r = decoupling({
      timeS: t,
      hr: t.map((i) => (i < mid ? 142 : 150)),
      speedMps: t.map((i) => (i < mid ? 1000 / 295 : 1000 / 300)),
    });
    expect(r.value).toBeCloseTo(6.9, 0);
  });
  it("découplage : null si séance courte", () => {
    const t = Array.from({ length: 1201 }, (_, i) => i);
    expect(decoupling({ timeS: t, hr: t.map(() => 140), speedMps: t.map(() => 3) }).value).toBeNull();
  });
  it("cadence en pas/min", () => {
    expect(cadenceSpm(86, 0.5)).toBe(173);
  });
});

describe("score de forme", () => {
  const today = "2026-12-31";
  const days = (n: number) => Array.from({ length: n }, (_, i) => addDays(today, -n + i));
  const baseCheckins: CheckinDay[] = days(28).map((d, i) => ({
    date: d,
    fatigue: 2 + (i % 2),
    sleepQuality: 3 + (i % 2),
    motivation: 4 - (i % 2),
    pain: 1,
  }));
  const baseNights: WellnessNight[] = days(60).map((d, i) => ({
    date: d,
    hrvMs: 60 + (i % 5) * 2,
    restingHr: 48 + (i % 3),
    sleepS: (7 + (i % 3) * 0.5) * 3600,
  }));

  it("données insuffisantes sans questionnaire ni VFC", () => {
    const r = readiness([], [], today);
    expect(r.insufficient).toBe(true);
    expect(r.score).toBeNull();
  });

  it("journée normale → vert, ~60 ; composantes et couverture complètes", () => {
    const r = readiness(
      [...baseCheckins, { date: today, fatigue: 2, sleepQuality: 4, motivation: 4, pain: 1 }],
      [...baseNights, { date: today, hrvMs: 64, restingHr: 49, sleepS: 7.5 * 3600 }],
      today,
    );
    expect(r.insufficient).toBe(false);
    expect(r.coverage).toBe(1);
    expect(r.light).toBe("vert");
    expect(r.score!).toBeGreaterThanOrEqual(55);
  });

  it("douleur au réveil 6/10 → rouge, score plafonné à 29", () => {
    const r = readiness(
      [...baseCheckins, { date: today, fatigue: 2, sleepQuality: 4, motivation: 4, pain: 6 }],
      baseNights,
      today,
    );
    expect(r.light).toBe("rouge");
    expect(r.score!).toBeLessThanOrEqual(29);
  });

  it("douleur +2 au-dessus de l'habituel → au plus orange", () => {
    const r = readiness(
      [...baseCheckins, { date: today, fatigue: 2, sleepQuality: 4, motivation: 4, pain: 3 }],
      baseNights,
      today,
    );
    expect(r.pain.cap).toBe("orange");
    expect(r.light).toBe("orange");
    expect(r.score!).toBeLessThanOrEqual(49);
  });

  it("mauvaise nuit + grosse fatigue → orange ou rouge", () => {
    const r = readiness(
      [...baseCheckins, { date: today, fatigue: 5, sleepQuality: 1, motivation: 1, pain: 1 }],
      [...baseNights, { date: today, hrvMs: 45, restingHr: 56, sleepS: 4 * 3600 }],
      today,
    );
    expect(["orange", "rouge"]).toContain(r.light);
    expect(r.score!).toBeLessThan(40);
  });
});

describe("alertes", () => {
  const today = "2026-12-10"; // jeudi
  const empty = { today, mornings: [], sessions: [], runs: [], lights: [] };

  it("A1 : signe d'alerte → uniquement « consulte »", () => {
    const a = alerts({ ...empty, sessions: [{ date: today, pain: 8, redFlags: ["snap"] }] });
    expect(a).toHaveLength(1);
    expect(a[0].code).toBe("A1");
  });

  it("A2 avant la charge, une seule alerte de charge", () => {
    const runs = [
      { date: "2026-11-20", distanceM: 10_000, movingS: 3000 },
      { date: today, distanceM: 25_000, movingS: 7500 },
    ];
    const a = alerts({ ...empty, mornings: [{ date: today, pain: 7 }], runs });
    expect(a.map((x) => x.code)).toEqual(["A2", "A6"]);
    expect(a[1].level).toBe("fort");
  });

  it("A5 : trois matins de suite ≥ 4/10", () => {
    const mornings = [0, 1, 2].map((k) => ({ date: addDays(today, -k), pain: 4 }));
    expect(alerts({ ...empty, mornings }).some((x) => x.code === "A5")).toBe(true);
  });

  it("A4 : douleur après séance > 5/10", () => {
    const a = alerts({ ...empty, sessions: [{ date: today, pain: 6, redFlags: [] }] });
    expect(a[0]).toMatchObject({ code: "A4", level: "attention" });
  });

  it("A8 : 5 jours orange sans douleur", () => {
    const lights = [4, 3, 2, 1, 0].map((k) => ({ date: addDays(today, -k), light: "orange" as const, painCapped: false }));
    expect(alerts({ ...empty, lights }).some((x) => x.code === "A8")).toBe(true);
  });

  it("aucune alerte sur ACWR / règle des 10 % : semaine modérée sans pic → rien", () => {
    const runs = [0, 7, 14, 21, 28].flatMap((k) => [
      { date: addDays(today, -k - 1), distanceM: 10_000, movingS: 3300 },
      { date: addDays(today, -k - 3), distanceM: 12_000, movingS: 4000 },
    ]);
    expect(alerts({ ...empty, runs })).toEqual([]);
  });
});

import { readinessVerdict, scienceSnapshot } from "./snapshot";

describe("snapshot", () => {
  it("assemble charge, PMC, forme, prédiction sans flux", () => {
    const today = "2026-12-10";
    const activities = Array.from({ length: 40 }, (_, i) => ({
      id: `a${i}`,
      date: addDays(today, -i * 2),
      sport: "running",
      distanceM: 10_000,
      movingS: 3300,
      elapsedS: 3400,
      avgHr: 145,
      rpe: i % 2 ? 3 : null,
      pain: null,
      redFlags: [],
      comment: null,
      plannedType: "ef",
    }));
    const s = scienceSnapshot({
      today,
      start: "2026-09-01",
      activities,
      checkins: [],
      nights: [],
      race: { distanceM: 10_000, timeS: 2397, date: "2026-11-20", name: "10 km" },
      targetS: 12600,
      phase: null,
    });
    expect(s.pmcToday!.ctl).toBeGreaterThan(0);
    expect(s.imputedShare42).toBeGreaterThan(0);
    expect(s.prediction!.vdot).toBeCloseTo(52, 0);
    expect(s.prediction!.K).toBeCloseTo(35, 0);
    expect(s.readiness.insufficient).toBe(true);
    expect(readinessVerdict(s.readiness)).toMatch(/Calibration/);
  });
});

import { pmcChart } from "./chart";
describe("graphique PMC", () => {
  it("bornes et zéro", () => {
    const c = pmcChart([
      { date: "a", ctl: 0, atl: 0, tsb: 0 },
      { date: "b", ctl: 10, atl: 50, tsb: -40 },
    ])!;
    expect(c.max).toBe(50);
    expect(c.min).toBe(-40);
    expect(c.ctl.split(" ")).toHaveLength(2);
    expect(c.zeroY).toBeCloseTo(55.6, 0);
  });
});

import { validateOverride } from "./params";
import { plannedSpike } from "./snapshot";
describe("pic prévu", () => {
  it("compare la séance prévue à la plus longue sortie récente", () => {
    expect(plannedSpike(25, 15.1)).toBe(0.66);
    expect(plannedSpike(10, 0)).toBeNull();
  });
});

describe("réglages", () => {
  it("valide les clés et les types", () => {
    expect(validateOverride({ athlete: { hrMax: 192, lthr: null }, srpe: { defaultRpeByType: { trail: 5 } } })).toEqual([]);
    expect(validateOverride({ athlete: { hrMax: "190" } })).toEqual(["athlete.hrMax : nombre attendu"]);
    expect(validateOverride({ foo: 1 })).toEqual(["foo : paramètre inconnu"]);
    expect(validateOverride([])).toHaveLength(1);
  });
});
