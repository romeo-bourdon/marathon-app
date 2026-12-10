// Paramètres du moteur scientifique (docs/SCIENCE.md, D41, D42).
// TOUT ce qui est un choix (constante publiée, convention ou conception) vit ici, nommé et commenté.
// Les fonctions de src/engine/science/ prennent `p: ScienceParams` : on peut surcharger n'importe quelle
// valeur (réglages de l'athlète, tests, expériences) avec `withParams({ ... })` sans toucher au code.

export interface ScienceParams {
  athlete: {
    /** FC max mesurée (D42 : 190 bpm). */
    hrMax: number;
    /** FC de repos de secours si aucune mesure récente (bpm). */
    hrRestDefault: number;
    /** FC au seuil (LTHR), si connue par un test ; null sinon. */
    lthr: number | null;
    /** Allure seuil (s/km) : allure T du VDOT 52 (SCIENCE §1). */
    thresholdPaceSPerKm: number;
    /** Allure marathon cible (s/km). */
    marathonPaceSPerKm: number;
  };
  srpe: {
    /** RPE par défaut selon le type de séance, dernier recours de la chaîne de charge. */
    defaultRpeByType: Record<string, number>;
    defaultRpe: number;
  };
  trimp: {
    /** Banister, homme : a·e^(b·x). Femme : 0,86 / 1,67. [À vérifier] */
    a: number;
    b: number;
    hrValidMin: number;
    hrValidMax: number;
    /** Trou de FC interpolé si plus court (s) ; au-delà, le segment ne compte pas. */
    maxGapS: number;
    /** Couverture FC minimale de la séance, sinon null. */
    minCoverage: number;
  };
  imputation: {
    /** Séances appariées minimales pour une régression personnelle (TRIMP→sRPE, rTSS→sRPE). */
    minPairs: number;
  };
  pmc: {
    ctlDays: number;
    atlDays: number;
  };
  readiness: {
    weights: { wellbeing: number; hrv: number; sleep: number; restingHr: number };
    hrvRefDays: number;
    hrvRefFallbackDays: number;
    hrvRefMinNights: number;
    hrvWindowDays: number;
    hrvWindowMinNights: number;
    otherRefDays: number;
    otherRefMinValues: number;
    restingHrWindowDays: number;
    restingHrWindowMin: number;
    sdFloor: { lnHrv: number; restingHr: number; sleepH: number; likert: number };
    zClamp: number;
    hrvZCap: number;
    hrvHighFlagZ: number;
    minCoverage: number;
    greenZ: number;
    redZ: number;
    /** Nombre de composantes sous `greenZ` qui suffit pour l'orange. */
    orangeIfComponentsBelow: number;
    scoreCenter: number;
    scoreSlope: number;
  };
  pain: {
    /** Échelle 0–10 (D42). Matin ≥ → rouge (A2). */
    morningRed: number;
    redScoreCap: number;
    /** Matin ≥ → au plus orange (A3). */
    morningOrange: number;
    /** Ou matin ≥ moyenne des 7 jours renseignés + delta (A3). */
    morningDeltaVsBaseline: number;
    baselineDays: number;
    orangeScoreCap: number;
    /** Après séance (A4) : > warn = au-delà du repère 5/10 de Silbernagel ; ≥ strong = avertissement fort. */
    afterSessionWarnAbove: number;
    afterSessionStrong: number;
    /** A5 : matins consécutifs ≥ morningOrange. */
    persistentMornings: number;
  };
  load: {
    /** A6 : séance vs plus longue course des N derniers jours (Garmin-RUNSAFE). */
    spikeLookbackDays: number;
    spikeInfo: number;
    spikeWarn: number;
    spikeStrong: number;
    /** A7 : volume de la semaine vs moyenne des N semaines précédentes. */
    weeklyLookbackWeeks: number;
    weeklyWarn: number;
    /** A8 : jours orange/rouge consécutifs sans douleur. */
    prolongedDays: number;
    /** I1 : volume moyen 4 semaines (km) sous lequel on informe (bloc spécifique). */
    lowVolumeKm: number;
    /** Plus lent que ça (s/km) = marche (D28). */
    walkPaceSPerKm: number;
  };
  zones: {
    /** Plafond « footing facile » en fraction de FC max. */
    easyCapPctMax: number;
    easyCapPctLthr: number;
    easyMinShare: number;
    easySkipFirstS: number;
  };
  decoupling: {
    minDurationS: number;
    skipFirstS: number;
    minHrCoverage: number;
    /** CV d'allure maximal pour une sortie « régulière ». */
    maxPaceCv: number;
    watchAbove: number;
    highAbove: number;
  };
  predict: {
    riegelK: number;
    tandaSePerKmS: number;
    tandaKMin: number;
    tandaKMax: number;
    tandaPMin: number;
    tandaPMax: number;
    windowWeeks: number;
    /** Sous cette sortie longue (km), on élargit la borne prudente. */
    longRunFullConfidenceKm: number;
    shortLongRunExtraS: number;
  };
}

export const DEFAULT_SCIENCE_PARAMS: ScienceParams = {
  athlete: {
    hrMax: 190,
    hrRestDefault: 50,
    lthr: null,
    thresholdPaceSPerKm: 247,
    marathonPaceSPerKm: 298,
  },
  srpe: {
    defaultRpeByType: {
      recup: 2,
      ef: 3,
      "sortie-longue": 4,
      allure: 6,
      seuil: 7,
      fractionne: 8,
      course: 9,
      football: 5,
      soccer: 5,
      cycling: 3,
      walking: 1,
    },
    defaultRpe: 3,
  },
  trimp: { a: 0.64, b: 1.92, hrValidMin: 30, hrValidMax: 230, maxGapS: 10, minCoverage: 0.8 },
  imputation: { minPairs: 20 },
  pmc: { ctlDays: 42, atlDays: 7 },
  readiness: {
    weights: { wellbeing: 0.4, hrv: 0.3, sleep: 0.15, restingHr: 0.15 },
    hrvRefDays: 60,
    hrvRefFallbackDays: 28,
    hrvRefMinNights: 14,
    hrvWindowDays: 7,
    hrvWindowMinNights: 3,
    otherRefDays: 28,
    otherRefMinValues: 10,
    restingHrWindowDays: 3,
    restingHrWindowMin: 2,
    sdFloor: { lnHrv: 0.05, restingHr: 1.5, sleepH: 0.5, likert: 0.5 },
    zClamp: 3,
    hrvZCap: 0.5,
    hrvHighFlagZ: 1.5,
    minCoverage: 0.4,
    greenZ: -0.5,
    redZ: -1.5,
    orangeIfComponentsBelow: 2,
    scoreCenter: 60,
    scoreSlope: 20,
  },
  pain: {
    morningRed: 6,
    redScoreCap: 29,
    morningOrange: 4,
    morningDeltaVsBaseline: 2,
    baselineDays: 7,
    orangeScoreCap: 49,
    afterSessionWarnAbove: 5,
    afterSessionStrong: 7,
    persistentMornings: 3,
  },
  load: {
    spikeLookbackDays: 30,
    spikeInfo: 0.1,
    spikeWarn: 0.3,
    spikeStrong: 1.0,
    weeklyLookbackWeeks: 4,
    weeklyWarn: 0.3,
    prolongedDays: 5,
    lowVolumeKm: 40,
    walkPaceSPerKm: 540,
  },
  zones: { easyCapPctMax: 0.78, easyCapPctLthr: 0.89, easyMinShare: 0.8, easySkipFirstS: 600 },
  decoupling: {
    minDurationS: 3600,
    skipFirstS: 600,
    minHrCoverage: 0.8,
    maxPaceCv: 0.1,
    watchAbove: 5,
    highAbove: 10,
  },
  predict: {
    riegelK: 1.07,
    tandaSePerKmS: 5.77,
    tandaKMin: 40.4,
    tandaKMax: 110.7,
    tandaPMin: 253,
    tandaPMax: 331,
    windowWeeks: 8,
    longRunFullConfidenceKm: 30,
    shortLongRunExtraS: 360,
  },
};

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };
export type ScienceParamsOverride = DeepPartial<ScienceParams>;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function merge<T>(base: T, over: unknown): T {
  if (!isPlainObject(over) || !isPlainObject(base)) return (over === undefined ? base : (over as T));
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined) continue;
    out[k] = k in out ? merge(out[k], v) : v;
  }
  return out as T;
}

/** Paramètres par défaut surchargés (fusion profonde). Une valeur absente garde son défaut. */
export function withParams(override: ScienceParamsOverride | null | undefined, base = DEFAULT_SCIENCE_PARAMS): ScienceParams {
  return merge(base, override ?? {});
}

/**
 * Vérifie une surcharge saisie à la main : clés connues et types identiques aux défauts
 * (un nombre fini là où il y a un nombre ; `lthr` accepte null). Renvoie la liste des erreurs.
 */
export function validateOverride(over: unknown, base: unknown = DEFAULT_SCIENCE_PARAMS, path = ""): string[] {
  if (!isPlainObject(over)) return [`${path || "racine"} : un objet { … } est attendu`];
  const errors: string[] = [];
  const b = base as Record<string, unknown>;
  for (const [k, v] of Object.entries(over)) {
    const here = path ? `${path}.${k}` : k;
    const isOpenMap = path === "srpe.defaultRpeByType";
    if (!(k in b) && !isOpenMap) {
      errors.push(`${here} : paramètre inconnu`);
      continue;
    }
    const ref = isOpenMap ? 0 : b[k];
    if (here === "athlete.lthr" && v === null) continue;
    if (isPlainObject(ref)) errors.push(...validateOverride(v, ref, here));
    else if (typeof ref === "number" || ref === null) {
      if (typeof v !== "number" || !Number.isFinite(v)) errors.push(`${here} : nombre attendu`);
    } else if (typeof v !== typeof ref) errors.push(`${here} : type attendu ${typeof ref}`);
  }
  return errors;
}
