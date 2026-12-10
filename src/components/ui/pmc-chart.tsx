import type { PmcChart as PmcChartData } from "@/engine/science/chart";

/** Trois courbes descriptives (SCIENCE §2) : charge ~6 semaines, ~1 semaine, fraîcheur. Pas de zone « idéale ». */
export function PmcChart({ data, ariaLabel }: { data: PmcChartData; ariaLabel: string }) {
  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label={ariaLabel} className="h-48 w-full">
        <g transform="scale(1 0.6)">
          <line x1="0" x2="100" y1={data.zeroY} y2={data.zeroY} className="stroke-line" strokeWidth="0.4" strokeDasharray="1 1" vectorEffect="non-scaling-stroke" />
          <polyline points={data.ctl} fill="none" className="stroke-accent-ink" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <polyline points={data.atl} fill="none" className="stroke-text-subtle" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          <polyline points={data.tsb} fill="none" className="stroke-info" strokeWidth="1.5" strokeDasharray="3 2" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-text-muted">
        <span><span className="text-accent-ink">━</span> charge moyenne ~6 sem. (CTL)</span>
        <span><span className="text-text-subtle">━</span> charge récente ~1 sem. (ATL)</span>
        <span><span className="text-info">┅</span> fraîcheur (TSB)</span>
        <span className="ml-auto tabular-nums">échelle {data.min} à {data.max} UA</span>
      </figcaption>
    </figure>
  );
}
