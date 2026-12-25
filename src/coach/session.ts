// Faits d'une séance envoyés au coach pour l'analyser (D20) : tout est calculé par engine/, le modèle explique.
import type { ActivityDetail } from "@/db/repository";
import type { ScienceParams } from "@/engine/science/params";
import { decoupling, easyRunCheck } from "@/engine/science/stream";
import { avgCadenceSpm, kmSplits } from "@/engine/splits";
import { formatClock, formatPaceRangeValue, formatPaceValue } from "@/lib/format";
import type { Session } from "@/planner/types";

export function sessionFacts(d: ActivityDetail, session: Session | undefined, params: ScienceParams): string {
  const a = d.activity;
  const out = [
    `Séance du ${a.date}, sport ${a.sport}.`,
    session
      ? `Prévu : ${session.type} « ${session.title} », ${session.distanceKm} km, allure ${formatPaceRangeValue(session.targetPace)} /km, FC ${session.targetHr.min}–${session.targetHr.max}. ${session.details}`
      : "Aucune séance prévue liée.",
    `Réalisé : ${a.distanceKm.toFixed(2)} km en ${formatClock(a.durationSec)}, allure ${a.avgPace ? formatPaceValue(a.avgPace) : "inconnue"} /km, FC moyenne ${a.avgHr ?? "non mesurée"}, dénivelé ${d.elevationGainM === null ? "inconnu" : `${Math.round(d.elevationGainM)} m`}.`,
  ];
  const s = d.stream;
  if (s) {
    const splits = kmSplits(s);
    if (splits.length) out.push(`Km par km : ${splits.map((k) => `${k.km}) ${formatPaceValue(k.paceS)}${k.avgHr ? ` à ${k.avgHr} bpm` : ""}`).join(" ; ")}.`);
    const cadence = avgCadenceSpm(s.cadence);
    if (cadence) out.push(`Cadence moyenne : ${cadence} pas/min (descriptif).`);
    const easy = easyRunCheck(s, params);
    if (easy) out.push(`Temps sous le plafond facile (${easy.cap} bpm) : ${Math.round(easy.shareUnder * 100)} %.`);
    const dec = decoupling(s, params);
    out.push(dec.value === null ? `Découplage : non calculé (${dec.reason}).` : `Découplage allure/FC : ${dec.value} % (${dec.reading}).`);
  } else out.push("Pas de séries temporelles (sortie enregistrée au téléphone) : ni FC, ni tours.");
  const j = d.journal;
  out.push(
    j
      ? `Journal : ressenti ${j.feeling ?? "—"}/5, RPE ${j.rpe ?? "—"}/10, douleur ${j.pain ?? "—"}/10${j.redFlags?.length ? `, SIGNES D'ALERTE : ${j.redFlags.join(", ")}` : ""}.${j.comment ? ` Commentaire : « ${j.comment} »` : ""}`
      : "Journal non rempli.",
  );
  return out.join("\n");
}

export const ANALYSIS_REQUEST = `Analyse la séance décrite dans # SÉANCE, en 4 courts paragraphes titrés en gras :
**En bref** (le constat principal), **Prévu / réalisé** (les écarts et leur cause probable), **Intensité** (allure et FC : la séance a-t-elle rempli son but ?), **Pour la suite** (une seule consigne concrète).
N'utilise que les chiffres fournis. Si la FC ou le journal manquent, dis ce que cela empêche de conclure. Un signe d'alerte déclaré passe avant tout : arrêter de courir et consulter.`;
