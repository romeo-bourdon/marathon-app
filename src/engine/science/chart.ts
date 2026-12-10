// Coordonnées du graphique CTL/ATL/TSB (0–100, y = 0 en haut) : calculées ici, l'UI ne fait que tracer.

import type { PmcPoint } from "./load";

export interface PmcChart {
  ctl: string;
  atl: string;
  tsb: string;
  zeroY: number;
  max: number;
  min: number;
  from: string;
  to: string;
}

/** Polylignes SVG (« x,y x,y … ») sur les `days` derniers jours. */
export function pmcChart(series: PmcPoint[], days = 120): PmcChart | null {
  const s = series.slice(-days);
  if (s.length < 2) return null;
  const values = s.flatMap((p) => [p.ctl, p.atl, p.tsb]);
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const y = (v: number) => Math.round(((max - v) / (max - min)) * 1000) / 10;
  const x = (i: number) => Math.round((i / (s.length - 1)) * 1000) / 10;
  const line = (k: "ctl" | "atl" | "tsb") => s.map((p, i) => `${x(i)},${y(p[k])}`).join(" ");
  return { ctl: line("ctl"), atl: line("atl"), tsb: line("tsb"), zeroY: y(0), max: Math.round(max), min: Math.round(min), from: s[0].date, to: s.at(-1)!.date };
}
