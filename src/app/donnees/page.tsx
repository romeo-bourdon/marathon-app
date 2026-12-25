import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AlertsCard, LIGHT_STATUS } from "@/components/ui/alerts-card";
import { AppNav } from "@/components/ui/app-nav";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icons";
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

const NBSP = "\u00A0";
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
        <p className="text-body-sm text-text-muted">
          Calculs du moteur (méthodes et limites dans <code>docs/SCIENCE.md</code>). Rien ici n&apos;est un avis médical.
        </p>
        <div className="mt-3 mb-5 flex flex-wrap gap-2">
          <ButtonLink href="/reglages" variant="secondary">
            Régler les paramètres
          </ButtonLink>
          <ButtonLink href="/coach" variant="secondary">
            En parler au coach
          </ButtonLink>
        </div>
        <div className="grid gap-grid-gap lg:grid-cols-2 [&>*]:min-w-0">
          {sci.alerts.length > 0 && (
            <div className="lg:col-span-2">
              <AlertsCard alerts={sci.alerts} />
            </div>
          )}

          <Card label="Forme du jour" badge={r.light ? <Chip tone={LIGHT_STATUS[r.light].tone}>{LIGHT_STATUS[r.light].word}</Chip> : <Chip>—</Chip>}>
            <p className="font-display text-num-lg text-text tabular-nums">{r.score ?? "—"}<span className="text-body text-text-subtle"> /100</span></p>
            <p className="mt-1 text-body-sm text-text-muted">{readinessVerdict(r)}</p>
            {/* Mobile (< 640 px) : liste structurée sans collision de colonnes */}
            <ul className="mt-4 divide-y divide-line text-body-sm tabular-nums sm:hidden">
              {r.components.map((c) => (
                <li key={c.key} className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 font-semibold text-text">{COMPONENT_LABEL[c.key]}</span>
                    <span className="shrink-0 whitespace-nowrap text-caption text-text-subtle">poids {Math.round(c.weight * 100)}{NBSP}%</span>
                  </div>
                  {c.missingReason && <p className="text-caption text-text-subtle">{c.missingReason}</p>}
                  <dl className="grid grid-cols-[auto_1fr_auto] gap-x-4 text-caption">
                    <div>
                      <dt className="text-micro uppercase text-text-subtle">Jour</dt>
                      <dd className="text-body-sm text-text">{fmt(c.value)}</dd>
                    </div>
                    <div>
                      <dt className="text-micro uppercase text-text-subtle">Normale</dt>
                      <dd className="whitespace-nowrap text-body-sm text-text">
                        {c.refMean === null ? "—" : `${fmt(c.refMean)}${NBSP}±${NBSP}${fmt(c.refSd)}`}
                      </dd>
                    </div>
                    <div className="text-right">
                      <dt className="text-micro uppercase text-text-subtle">z</dt>
                      <dd className="text-body-sm text-text">{fmt(c.z)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
            {/* Tablette / PC (≥ 640 px) : tableau aéré */}
            <table className="mt-4 hidden w-full text-body-sm tabular-nums sm:table">
              <thead className="text-caption text-text-subtle">
                <tr>
                  <th className="pb-1.5 pr-3 text-left font-normal">Mesure</th>
                  <th className="pb-1.5 pl-3 text-right font-normal">Jour</th>
                  <th className="pb-1.5 pl-3 text-right font-normal">Normale</th>
                  <th className="pb-1.5 pl-3 text-right font-normal">z</th>
                  <th className="pb-1.5 pl-3 text-right font-normal">Poids</th>
                </tr>
              </thead>
              <tbody>
                {r.components.map((c) => (
                  <tr key={c.key} className="border-t-(length:--border-hairline) border-line">
                    <td className="py-2 pr-3 text-text">
                      {COMPONENT_LABEL[c.key]}
                      {c.missingReason && <span className="block text-caption text-text-subtle">{c.missingReason}</span>}
                    </td>
                    <td className="py-2 pl-3 text-right whitespace-nowrap">{fmt(c.value)}</td>
                    <td className="py-2 pl-3 text-right whitespace-nowrap">
                      {c.refMean === null ? "—" : `${fmt(c.refMean)}${NBSP}±${NBSP}${fmt(c.refSd)}`}
                    </td>
                    <td className="py-2 pl-3 text-right whitespace-nowrap">{fmt(c.z)}</td>
                    <td className="py-2 pl-3 text-right whitespace-nowrap">{Math.round(c.weight * 100)}{NBSP}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-caption text-text-subtle">
              Score = 60 + 20 × z moyen pondéré · couverture {Math.round(r.coverage * 100)}{NBSP}% · douleur ce matin {r.pain.today ?? "—"}/10
              {r.pain.baseline !== null && ` (habituel ${fmt(r.pain.baseline, 1)})`}
              {r.calibration.calibrating && ` · calibration : ${r.calibration.checkins}/${r.calibration.checkinsNeeded} questionnaires, ${r.calibration.hrvNights}/${r.calibration.hrvNeeded} nuits VFC`}
            </p>
            {r.flags.map((f) => <p key={f} className="text-caption text-info">{f}</p>)}
          </Card>

          <Card label="Charge d'entraînement" badge={<span className="shrink-0 whitespace-nowrap text-caption text-text-subtle">UA = RPE × min</span>}>
            {chart ? <PmcChart data={chart} ariaLabel={`Charge du ${formatDate(chart.from)} au ${formatDate(chart.to)}`} /> : <p className="text-body-sm text-text-muted">Pas encore de charge.</p>}
            <dl className="mt-3 grid grid-cols-3 gap-x-2 gap-y-3 tabular-nums">
              <div className="flex flex-col"><dt className="order-2 text-caption text-text-subtle">CTL (~6 sem.)</dt><dd className="order-1 font-display text-num-sm">{fmt(sci.pmcToday?.ctl ?? null, 0)}</dd></div>
              <div className="flex flex-col"><dt className="order-2 text-caption text-text-subtle">ATL (~1 sem.)</dt><dd className="order-1 font-display text-num-sm">{fmt(sci.pmcToday?.atl ?? null, 0)}</dd></div>
              <div className="flex flex-col"><dt className="order-2 text-caption text-text-subtle">TSB (fraîcheur)</dt><dd className="order-1 font-display text-num-sm">{fmt(sci.pmcToday?.tsb ?? null, 0)}</dd></div>
              <div className="flex flex-col"><dt className="order-2 text-caption text-text-subtle">Monotonie 7 j</dt><dd className="order-1 font-display text-num-sm">{fmt(sci.monotony.monotony)}</dd></div>
              <div className="flex flex-col"><dt className="order-2 text-caption text-text-subtle">Strain 7 j</dt><dd className="order-1 font-display text-num-sm">{sci.monotony.strain ?? "—"}</dd></div>
              <div className="flex flex-col"><dt className="order-2 text-caption text-text-subtle">Charge estimée (42 j)</dt><dd className="order-1 font-display text-num-sm">{Math.round(sci.imputedShare42 * 100)}{NBSP}%</dd></div>
            </dl>
            <p className="mt-3 text-caption text-text-subtle">
              Courbes descriptives, sans zone « idéale ». « Charge estimée » = part des séances sans RPE saisie (imputée par TRIMP, allure ou défaut) : remplis ton RPE pour la faire baisser.
            </p>
          </Card>

          <Card label="Prédiction marathon" badge={<span className="shrink-0 whitespace-nowrap text-caption text-text-subtle">fenêtre, pas un chiffre</span>}>
            {!pr ? (
              <p className="text-body-sm text-text-muted">Aucune course ou test récent avec un temps.</p>
            ) : (
              <>
                <dl className="grid grid-cols-3 gap-2 tabular-nums">
                  <div className="flex flex-col"><dt className="order-2 text-caption text-text-subtle">Optimiste</dt><dd className="order-1 font-display text-num-sm">{formatClock(pr.optimisticS)}</dd></div>
                  <div className="flex flex-col"><dt className="order-2 text-caption text-text-subtle">Centre (Tanda)</dt><dd className="order-1 font-display text-num-sm">{pr.centerS ? formatClock(pr.centerS) : "—"}</dd></div>
                  <div className="flex flex-col"><dt className="order-2 text-caption text-text-subtle">Prudente</dt><dd className="order-1 font-display text-num-sm">{pr.prudentS ? formatClock(pr.prudentS) : "—"}</dd></div>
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

          <Card label="Footings faciles (14 j)" badge={<span className="shrink-0 whitespace-nowrap text-caption text-text-subtle">plafond {easyCap(params)}{NBSP}bpm</span>}>
            {sci.easyRuns.length === 0 ? (
              <p className="text-body-sm text-text-muted">Aucun footing avec FC sur la période (montre).</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line text-body-sm tabular-nums">
                {sci.easyRuns.map((e) => (
                  <li key={e.id}>
                    <Link
                      href={`/seances/${e.id}`}
                      className="focus-ring -mx-2 flex min-h-(--touch-min) flex-wrap items-center justify-between gap-2 rounded-ctl px-2 py-1.5 transition-colors duration-(--motion-fast) ease-out hover:bg-surface-raised motion-reduce:transition-none"
                    >
                      <span className="font-semibold text-text">{formatDate(e.date)}</span>
                      <span className="text-text-muted">{Math.round(e.shareUnder * 100)}{NBSP}% sous {e.cap}{NBSP}bpm</span>
                      <Chip tone={e.isEasy ? "good" : "warn"}>{e.isEasy ? "Facile" : "Trop haut"}</Chip>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-caption text-text-subtle">Convention : ≥ {Math.round(params.zones.easyMinShare * 100)}{NBSP}% du temps sous {Math.round(params.zones.easyCapPctMax * 100)}{NBSP}% de la FC max (± 7–10{NBSP}bpm), 10 premières minutes exclues.</p>
          </Card>

          <Card label="Dérive cardiaque (dernière sortie ≥ 60 min)">
            {!dec ? (
              <p className="text-body-sm text-text-muted">Pas encore de sortie longue avec FC.</p>
            ) : dec.result.value === null ? (
              <p className="text-body-sm text-text-muted">{formatDate(dec.date)} : {dec.result.reason}.</p>
            ) : (
              <>
                <p className="font-display text-num-lg tabular-nums">{fmt(dec.result.value, 1)}{NBSP}%</p>
                <p className="mt-1 text-body-sm text-text-muted">
                  {dec.result.reading} (repère conventionnel : 5{NBSP}%)
                </p>
                <Link
                  href={`/seances/${dec.id}`}
                  className="focus-ring -mx-2 mt-1 inline-flex min-h-(--touch-min) items-center gap-1 rounded-sm px-2 text-label text-accent-ink hover:underline"
                >
                  Voir la séance du {formatDate(dec.date)}
                  <Icon name="chevron" className="size-4" />
                </Link>
              </>
            )}
            <p className="mt-2 text-caption text-text-subtle">Découplage allure/FC entre les deux moitiés. Facteurs : chaleur, dénivelé, capteur, et surtout une première moitié trop rapide.</p>
          </Card>

          <Card label="Zones et allures">
            <ul className="grid grid-cols-2 gap-1.5 text-body-sm tabular-nums">
              {zonesPctMax(params.athlete.hrMax).map((z) => (
                <li key={z.name}><span className="text-text-subtle">{z.name}</span> {z.min}–{z.max}{NBSP}bpm</li>
              ))}
            </ul>
            {pr && (
              <p className="mt-3 text-body-sm text-text-muted tabular-nums">
                Allures Daniels (VDOT {fmt(pr.vdot, 0)}) : E{NBSP}{formatPaceValue(paceAtVdotFraction(pr.vdot, 0.74))}–{formatPaceValue(paceAtVdotFraction(pr.vdot, 0.59))}, T{NBSP}≈{NBSP}{formatPaceValue(paceAtVdotFraction(pr.vdot, 0.88))}, I{NBSP}≈{NBSP}{formatPaceValue(paceAtVdotFraction(pr.vdot, 0.975))}{NBSP}/km · objectif M{NBSP}{formatPaceValue(race.targetPace)}/km
              </p>
            )}
            <p className="mt-3 text-caption text-text-subtle">FC max {params.athlete.hrMax}{NBSP}bpm (mesurée). Pourcentages Daniels à vérifier sur le calculateur officiel.</p>
          </Card>
        </div>
        <div className="mt-6">
          <ButtonLink href="/echeances" variant="secondary" block>
            Échéances (courses, tests)
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
