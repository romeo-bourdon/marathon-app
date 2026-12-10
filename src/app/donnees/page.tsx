import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AlertsCard, LIGHT_STATUS } from "@/components/ui/alerts-card";
import { AppNav } from "@/components/ui/app-nav";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { PmcChart } from "@/components/ui/pmc-chart";
import { getPlanStart, getRace } from "@/db/repository";
import { getScienceInputs, getScienceParams } from "@/db/science";
import { pmcChart } from "@/engine/science/chart";
import { paceAtVdotFraction } from "@/engine/science/predict";
import { readinessVerdict, scienceSnapshot } from "@/engine/science/snapshot";
import { easyCap, zonesPctMax } from "@/engine/science/stream";
import { todayInParis } from "@/lib/dates";
import { formatClock, formatDate, formatPaceValue } from "@/lib/format";
import { currentWeek } from "@/planner/calendar";
import { phaseForWeek } from "@/planner/plan";

export const maxDuration = 60;

const COMPONENT_LABEL = { wellbeing: "Questionnaire", hrv: "VFC (ln rMSSD, 7 j)", sleep: "Sommeil (h)", restingHr: "FC de repos (3 j)" } as const;

export default function DataPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-96 w-full max-w-content animate-pulse px-page-x pt-20" />}>
      <Data />
    </Suspense>
  );
}

async function Data() {
  await connection();
  const today = todayInParis();
  const [race, planStart, { params }] = await Promise.all([getRace(), getPlanStart(), getScienceParams()]);
  const phase = phaseForWeek(Math.max(1, currentWeek(planStart, today))).id;
  const sci = scienceSnapshot(await getScienceInputs(today, { streamDays: 120, targetS: race.targetTimeSec, phase }), params);
  const r = sci.readiness;
  const chart = pmcChart(sci.pmc, 120);
  const pr = sci.prediction;
  const dec = sci.lastLongRunDecoupling;
  const fmt = (x: number | null, d = 2) => (x === null ? "—" : x.toFixed(d).replace(".", ","));

  return (
    <>
      <AppNav current="/donnees" aside={formatDate(today)} />
      <main className="mx-auto w-full max-w-content px-page-x pt-6 pb-28 lg:pt-8 lg:pb-12">
        <h1 className="mb-1 font-display text-title-lg text-text">Données</h1>
        <p className="mb-5 text-body-sm text-text-muted">
          Calculs du moteur (méthodes et limites dans <code>docs/SCIENCE.md</code>). Rien ici n&apos;est un avis médical.{" "}
          <Link href="/reglages" className="text-accent-ink underline">
            Régler les paramètres
          </Link>{" "}
          ·{" "}
          <Link href="/coach" className="text-accent-ink underline">
            En parler au coach
          </Link>
        </p>
        <div className="grid gap-grid-gap lg:grid-cols-2 [&>*]:min-w-0">
          {sci.alerts.length > 0 && (
            <div className="lg:col-span-2">
              <AlertsCard alerts={sci.alerts} />
            </div>
          )}

          <Card label="Forme du jour" badge={r.light ? <Chip tone={LIGHT_STATUS[r.light].tone}>{LIGHT_STATUS[r.light].word}</Chip> : <Chip>—</Chip>}>
            <p className="font-display text-num-lg text-text tabular-nums">{r.score ?? "—"}<span className="text-body text-text-subtle"> /100</span></p>
            <p className="mt-1 text-body-sm text-text-muted">{readinessVerdict(r)}</p>
            <table className="mt-4 w-full text-body-sm tabular-nums">
              <thead className="text-caption text-text-subtle">
                <tr><th className="text-left font-normal">Mesure</th><th className="text-right font-normal">Jour</th><th className="text-right font-normal">Normale</th><th className="text-right font-normal">z</th><th className="text-right font-normal">Poids</th></tr>
              </thead>
              <tbody>
                {r.components.map((c) => (
                  <tr key={c.key} className="border-t-(length:--border-hairline) border-line">
                    <td className="py-1.5 text-text">{COMPONENT_LABEL[c.key]}{c.missingReason && <span className="block text-caption text-text-subtle">{c.missingReason}</span>}</td>
                    <td className="text-right">{fmt(c.value)}</td>
                    <td className="text-right">{c.refMean === null ? "—" : `${fmt(c.refMean)} ± ${fmt(c.refSd)}`}</td>
                    <td className="text-right">{fmt(c.z)}</td>
                    <td className="text-right">{Math.round(c.weight * 100)} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-caption text-text-subtle">
              Score = 60 + 20 × z moyen pondéré · couverture {Math.round(r.coverage * 100)} % · douleur ce matin {r.pain.today ?? "—"}/10
              {r.pain.baseline !== null && ` (habituel ${fmt(r.pain.baseline, 1)})`}
              {r.calibration.calibrating && ` · calibration : ${r.calibration.checkins}/${r.calibration.checkinsNeeded} questionnaires, ${r.calibration.hrvNights}/${r.calibration.hrvNeeded} nuits VFC`}
            </p>
            {r.flags.map((f) => <p key={f} className="text-caption text-info">{f}</p>)}
          </Card>

          <Card label="Charge d'entraînement" badge={<span className="text-caption text-text-subtle">UA = RPE × min</span>}>
            {chart ? <PmcChart data={chart} ariaLabel={`Charge du ${formatDate(chart.from)} au ${formatDate(chart.to)}`} /> : <p className="text-body-sm text-text-muted">Pas encore de charge.</p>}
            <dl className="mt-3 grid grid-cols-3 gap-2 tabular-nums">
              <div><dt className="text-caption text-text-subtle">CTL (~6 sem.)</dt><dd className="font-display text-num-sm">{fmt(sci.pmcToday?.ctl ?? null, 0)}</dd></div>
              <div><dt className="text-caption text-text-subtle">ATL (~1 sem.)</dt><dd className="font-display text-num-sm">{fmt(sci.pmcToday?.atl ?? null, 0)}</dd></div>
              <div><dt className="text-caption text-text-subtle">TSB (fraîcheur)</dt><dd className="font-display text-num-sm">{fmt(sci.pmcToday?.tsb ?? null, 0)}</dd></div>
              <div><dt className="text-caption text-text-subtle">Monotonie 7 j</dt><dd className="font-display text-num-sm">{fmt(sci.monotony.monotony)}</dd></div>
              <div><dt className="text-caption text-text-subtle">Strain 7 j</dt><dd className="font-display text-num-sm">{sci.monotony.strain ?? "—"}</dd></div>
              <div><dt className="text-caption text-text-subtle">Charge estimée (42 j)</dt><dd className="font-display text-num-sm">{Math.round(sci.imputedShare42 * 100)} %</dd></div>
            </dl>
            <p className="mt-3 text-caption text-text-subtle">
              Courbes descriptives, sans zone « idéale ». « Charge estimée » = part des séances sans RPE saisie (imputée par TRIMP, allure ou défaut) : remplis ton RPE pour la faire baisser.
            </p>
          </Card>

          <Card label="Prédiction marathon" badge={<span className="text-caption text-text-subtle">fenêtre, pas un chiffre</span>}>
            {!pr ? (
              <p className="text-body-sm text-text-muted">Aucune course ou test récent avec un temps.</p>
            ) : (
              <>
                <dl className="grid grid-cols-3 gap-2 tabular-nums">
                  <div><dt className="text-caption text-text-subtle">Optimiste</dt><dd className="font-display text-num-sm">{formatClock(pr.optimisticS)}</dd></div>
                  <div><dt className="text-caption text-text-subtle">Centre (Tanda)</dt><dd className="font-display text-num-sm">{pr.centerS ? formatClock(pr.centerS) : "—"}</dd></div>
                  <div><dt className="text-caption text-text-subtle">Prudente</dt><dd className="font-display text-num-sm">{pr.prudentS ? formatClock(pr.prudentS) : "—"}</dd></div>
                </dl>
                <ul className="mt-3 flex flex-col gap-1 text-body-sm text-text-muted">
                  <li>Référence : {pr.race?.name} du {formatDate(pr.race!.date)} → VDOT {fmt(pr.vdot, 1)} (marathon équivalent {formatClock(pr.vdotMarathonS)}, Riegel {formatClock(pr.riegelS)}).</li>
                  <li>8 dernières semaines : {fmt(pr.K, 1)} km/sem, allure moyenne {pr.P ? `${formatPaceValue(pr.P)}/km` : "—"}, plus longue sortie {fmt(pr.longestRunKm, 1)} km.</li>
                  {pr.tanda && !pr.tanda.inDomain && <li>Tanda donnerait {formatClock(pr.tanda.timeS)}, mais hors de son domaine de validité (40–111 km/sem).</li>}
                  {pr.volumeForTargetKm !== null && <li>Volume moyen nécessaire pour {formatClock(race.targetTimeSec)} à cette allure : ≈ {pr.volumeForTargetKm} km/sem sur 8 semaines.</li>}
                  {pr.notes.map((n) => <li key={n}>{n}</li>)}
                </ul>
                <p className="mt-3 text-caption text-text-subtle">Riegel et VDOT sont optimistes au marathon ; ton facteur limitant est l&apos;endurance (volume, sortie longue), pas la vitesse. Ne jamais accélérer les footings pour « améliorer » la prédiction.</p>
              </>
            )}
          </Card>

          <Card label="Footings faciles (14 j)" badge={<span className="text-caption text-text-subtle">plafond {easyCap(params)} bpm</span>}>
            {sci.easyRuns.length === 0 ? (
              <p className="text-body-sm text-text-muted">Aucun footing avec FC sur la période (montre).</p>
            ) : (
              <ul className="flex flex-col gap-1.5 text-body-sm tabular-nums">
                {sci.easyRuns.map((e) => (
                  <li key={e.id} className="flex items-center justify-between">
                    <Link href={`/seances/${e.id}`} className="text-text underline-offset-2 hover:underline">{formatDate(e.date)}</Link>
                    <span className="text-text-muted">{Math.round(e.shareUnder * 100)} % sous {e.cap} bpm</span>
                    <Chip tone={e.isEasy ? "good" : "warn"}>{e.isEasy ? "Facile" : "Trop haut"}</Chip>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-caption text-text-subtle">Convention : ≥ {Math.round(params.zones.easyMinShare * 100)} % du temps sous {Math.round(params.zones.easyCapPctMax * 100)} % de la FC max (± 7–10 bpm), 10 premières minutes exclues.</p>
          </Card>

          <Card label="Dérive cardiaque (dernière sortie ≥ 60 min)">
            {!dec ? (
              <p className="text-body-sm text-text-muted">Pas encore de sortie longue avec FC.</p>
            ) : dec.result.value === null ? (
              <p className="text-body-sm text-text-muted">{formatDate(dec.date)} : {dec.result.reason}.</p>
            ) : (
              <>
                <p className="font-display text-num-lg tabular-nums">{fmt(dec.result.value, 1)} %</p>
                <p className="text-body-sm text-text-muted">
                  <Link href={`/seances/${dec.id}`} className="underline">{formatDate(dec.date)}</Link> · {dec.result.reading} (repère conventionnel : 5 %)
                </p>
              </>
            )}
            <p className="mt-3 text-caption text-text-subtle">Découplage allure/FC entre les deux moitiés. Facteurs : chaleur, dénivelé, capteur, et surtout une première moitié trop rapide.</p>
          </Card>

          <Card label="Zones et allures">
            <ul className="grid grid-cols-2 gap-1.5 text-body-sm tabular-nums">
              {zonesPctMax(params.athlete.hrMax).map((z) => (
                <li key={z.name}><span className="text-text-subtle">{z.name}</span> {z.min}–{z.max} bpm</li>
              ))}
            </ul>
            {pr && (
              <p className="mt-3 text-body-sm text-text-muted tabular-nums">
                Allures Daniels (VDOT {fmt(pr.vdot, 0)}) : E {formatPaceValue(paceAtVdotFraction(pr.vdot, 0.74))}–{formatPaceValue(paceAtVdotFraction(pr.vdot, 0.59))}, T ≈ {formatPaceValue(paceAtVdotFraction(pr.vdot, 0.88))}, I ≈ {formatPaceValue(paceAtVdotFraction(pr.vdot, 0.975))} /km · objectif M {formatPaceValue(race.targetPace)}/km
              </p>
            )}
            <p className="mt-3 text-caption text-text-subtle">FC max {params.athlete.hrMax} bpm (mesurée). Pourcentages Daniels à vérifier sur le calculateur officiel.</p>
          </Card>
        </div>
        <p className="mt-6 text-body-sm"><Link href="/echeances" className="text-accent-ink underline">Échéances (courses, tests)</Link></p>
      </main>
    </>
  );
}
