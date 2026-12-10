// Données RÉELLES de référence : course, profil athlète, zones.
// (Les données fictives vivent dans ./mock/.)

import type { Race } from "@/db/types";
import type { Range, TrainingZones } from "@/planner/types";

export const RACE: Race = {
  name: "Marathon du Lac d'Annecy",
  // ⚠️ Date à confirmer : la date officielle 2027 n'est pas encore publiée (prévue mi-avril).
  // Si elle change, ajuster aussi le nombre de semaines dans WEEKS (planner/plan.ts, le dernier dimanche = jour J).
  date: "2027-04-18",
  distanceKm: 42.195,
  targetTimeSec: 3 * 3600 + 30 * 60,
  targetPace: 298, // 4'58/km
};

// Lancement du Défi : 5 km de référence en 18'51 (D17). L'historique est importé depuis cette date ;
// les activités antérieures au plan n'ont pas de séance prévue (« hors plan »).
export const PROJECT_START = "2026-04-04";

// Un lundi. En pratique, l'athlète est encore en « phase libre » (pas strictement le plan) :
// ~40-50 km/semaine et sortie longue déjà à 22 km, donc au-dessus des premières semaines prévues.
export const PLAN_START = "2026-09-21";

// FC max 190 bpm, mesurée (D42). Le moteur scientifique lit la sienne dans src/engine/science/params.ts.
export const HR_MAX = 190;

/** Fourchette de FC en % de la FC max → bpm. */
function hr(minPct: number, maxPct: number): Range {
  return { min: Math.round((HR_MAX * minPct) / 100), max: Math.round((HR_MAX * maxPct) / 100) };
}

// Zones d'allure (s/km) et de fréquence cardiaque (% FC max → bpm).
export const ZONES: TrainingZones = {
  recup: { pace: { min: 370, max: 395 }, hr: hr(62, 71) }, // 118–135
  ef: { pace: { min: 345, max: 370 }, hr: hr(69, 77) }, // 131–146
  "sortie-longue": { pace: { min: 340, max: 360 }, hr: hr(71, 78) }, // 135–148
  allure: { pace: { min: 293, max: 300 }, hr: hr(82, 86) }, // 156–163
  seuil: { pace: { min: 270, max: 280 }, hr: hr(87, 91) }, // 165–173
  fractionne: { pace: { min: 235, max: 245 }, hr: hr(91, 97) }, // 173–184
  course: { pace: { min: 295, max: 300 }, hr: hr(82, 88) }, // 156–167
};

// Performances de référence réelles (prédiction, SCIENCE §4) : complétées par les échéances passées avec résultat.
export const REFERENCE_PERFORMANCES = [
  { name: "5 km de référence", date: "2026-04-04", distanceM: 5_000, timeS: 18 * 60 + 51 },
  { name: "10 km", date: "2026-11-20", distanceM: 10_000, timeS: 39 * 60 + 57 },
];
