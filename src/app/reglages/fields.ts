// Réglages courants du moteur, en clair : le reste se règle en JSON (mode avancé).
import { DEFAULT_SCIENCE_PARAMS, type ScienceParams, type ScienceParamsOverride } from "@/engine/science/params";

export interface SettingField {
  /** Chemin « groupe.clé » dans ScienceParams. */
  path: string;
  label: string;
  hint: string;
  min: number;
  max: number;
  /** percent : saisi en %, stocké en fraction. */
  percent?: boolean;
  optional?: boolean;
}

export const SETTING_FIELDS: SettingField[] = [
  { path: "athlete.hrMax", label: "FC max (bpm)", hint: "Mesurée. Elle décale toutes les zones.", min: 150, max: 230 },
  { path: "athlete.hrRestDefault", label: "FC de repos par défaut (bpm)", hint: "Utilisée sans mesure récente de la montre.", min: 30, max: 90 },
  { path: "athlete.lthr", label: "FC au seuil (bpm)", hint: "Laisse vide tant que tu n'as pas fait de test.", min: 120, max: 220, optional: true },
  { path: "zones.easyCapPctMax", label: "Plafond des footings (% FC max)", hint: "Au-dessus, un footing compte comme trop rapide.", min: 60, max: 90, percent: true },
  { path: "pain.morningOrange", label: "Douleur au réveil : alléger à partir de", hint: "Sur 10.", min: 1, max: 10 },
  { path: "pain.morningRed", label: "Douleur au réveil : pas de qualité à partir de", hint: "Sur 10.", min: 1, max: 10 },
  { path: "load.spikeWarn", label: "Alerte sortie trop longue (%)", hint: "Hausse par rapport à ta plus longue sortie des 30 jours.", min: 5, max: 200, percent: true },
  { path: "load.weeklyWarn", label: "Alerte volume de la semaine (%)", hint: "Hausse par rapport à la moyenne des 4 semaines précédentes.", min: 5, max: 200, percent: true },
];

type Groups = Record<string, Record<string, number | null>>;

/** Valeur affichée d'un réglage (en % si besoin) ; vide si non défini. */
export function fieldValue(params: ScienceParams, f: SettingField): string {
  const [g, k] = f.path.split(".");
  const v = (params as unknown as Groups)[g][k];
  return v === null ? "" : String(f.percent ? Math.round(v * 1000) / 10 : v);
}

/** Fusionne les champs saisis dans la surcharge existante ; une valeur égale au défaut est retirée. */
export function mergeFields(override: ScienceParamsOverride, get: (path: string) => string): { override: ScienceParamsOverride; errors: string[] } {
  const out = structuredClone(override) as unknown as Groups;
  const errors: string[] = [];
  for (const f of SETTING_FIELDS) {
    const [g, k] = f.path.split(".");
    const raw = get(f.path).trim().replace(",", ".");
    const n = raw === "" ? null : Number(raw);
    if ((n === null && !f.optional) || (n !== null && (!Number.isFinite(n) || n < f.min || n > f.max))) {
      errors.push(`${f.label} : entre ${f.min} et ${f.max}`);
      continue;
    }
    const value = n !== null && f.percent ? Math.round(n * 10) / 1000 : n;
    const { [k]: _old, ...rest } = out[g] ?? {};
    void _old;
    const group = value === (DEFAULT_SCIENCE_PARAMS as unknown as Groups)[g][k] ? rest : { ...rest, [k]: value };
    if (Object.keys(group).length) out[g] = group;
    else delete out[g];
  }
  return { override: out as unknown as ScienceParamsOverride, errors };
}
