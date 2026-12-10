import { ScaleInput } from "@/components/ui/scale-input";
import { TextField } from "@/components/ui/text-field";
import type { Checkin } from "@/db/repository";
import { RED_FLAG_LABELS, type RedFlag } from "@/engine/science/alerts";

export const FEELING_WORDS = ["Épuisé", "Difficile", "Correct", "Bien", "Excellent"];

/** Ancres CR-10 de Foster traduites (SCIENCE §1) ; 6, 8 et 9 n'ont pas de libellé. */
export const RPE_WORDS = ["Très très facile", "Facile", "Modéré", "Un peu difficile", "Difficile", "", "Très difficile", "", "", "Maximal"];

/** Douleur 0–10 (D42) : le repère du modèle de surveillance est 5/10. */
export const PAIN_WORDS = [
  "Aucune",
  "Très légère",
  "Légère",
  "Gênante",
  "Modérée",
  "Repère : 5/10, limite du modèle",
  "Nette",
  "Forte",
  "Très forte",
  "Sévère",
  "Maximale",
];

export function PainScale({ defaultValue, legend = "Douleur (Achille)", required }: { defaultValue?: number | null; legend?: string; required?: boolean }) {
  return (
    <ScaleInput
      legend={legend}
      name="pain"
      min={0}
      max={10}
      lowLabel="0 · aucune"
      highLabel="10 · maximale"
      words={PAIN_WORDS}
      defaultValue={defaultValue ?? undefined}
      required={required}
    />
  );
}

/** 3 cases « signes d'alerte » (A1). Une case cochée → l'app ne dit qu'une chose : consulter. */
export function RedFlagsField({ checked = [] }: { checked?: RedFlag[] }) {
  return (
    <fieldset className="flex flex-col gap-2 rounded-md border-(length:--border-hairline) border-line p-3.5">
      <legend className="px-1 text-label text-text">Signes d&apos;alerte (rare)</legend>
      {(Object.keys(RED_FLAG_LABELS) as RedFlag[]).map((k) => (
        <label key={k} className="flex min-h-(--touch-min) cursor-pointer items-center gap-3 text-body-sm text-text">
          <input type="checkbox" name="redFlags" value={k} defaultChecked={checked.includes(k)} className="size-5 accent-(--color-alert)" />
          {RED_FLAG_LABELS[k]}
        </label>
      ))}
      <p className="text-caption text-text-subtle">Si tu coches une case : arrête de courir et consulte rapidement.</p>
    </fieldset>
  );
}

/** Les 4 échelles du questionnaire du matin + la note (DESIGN.md §6 « Journal »). */
export function CheckinFields({ checkin }: { checkin: Checkin | null }) {
  return (
    <>
      <ScaleInput legend="Fatigue" name="fatigue" lowLabel="Reposé" highLabel="Épuisé" defaultValue={checkin?.fatigue ?? undefined} required />
      <ScaleInput legend="Sommeil ressenti" name="sleep" lowLabel="Très mauvais" highLabel="Excellent" defaultValue={checkin?.sleepQuality ?? undefined} required />
      <PainScale legend="Douleur au réveil (Achille)" defaultValue={checkin?.pain} required />
      <ScaleInput legend="Motivation" name="motivation" lowLabel="Faible" highLabel="Très forte" defaultValue={checkin?.motivation ?? undefined} required />
      <TextField
        id="checkin-note"
        name="note"
        label="Comment tu te sens ? (facultatif)"
        hint="Stress, cours, sensations, contexte : le coach le lira."
        multiline
        defaultValue={checkin?.note ?? ""}
        maxLength={1000}
      />
    </>
  );
}
