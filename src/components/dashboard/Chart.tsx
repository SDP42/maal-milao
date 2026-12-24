"use client";

import { useState, type KeyboardEvent } from "react";
import { useLang } from "@/lib/i18n/local";

export interface Series { key: string; name: string; colour: string }
export interface Column { label: string; full: string; values: number[] }
const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const short = (n: number, top: number) => (!n ? "₹0" : top >= 100_000 ? `₹${+(n / 100_000).toFixed(1)} L` : top >= 10_000 ? `₹${+(n / 1000).toFixed(1)}K` : rs(n));
/** A round number just above the highest column. */
function ceiling(max: number): number { const p = 10 ** Math.floor(Math.log10(Math.max(1, max))); return ([1, 2, 4, 6, 8, 10].find((k) => k * p >= max) ?? 10) * p; }

/** Stacked columns. Point, tap or use the arrow keys to read one; the same numbers are in the table below. */
export function Columns({ title, series, columns }: { title: string; series: Series[]; columns: Column[] }) {
  const { t } = useLang();
  const [on, setOn] = useState<number | null>(null);
  const sum = (c: Column) => c.values.reduce((a, b) => a + b, 0);
  const top = ceiling(Math.max(...columns.map(sum), 1));
  const every = Math.ceil(columns.length / 5);
  const key = (e: KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); setOn((x) => Math.min(columns.length - 1, Math.max(0, (x ?? (d > 0 ? -1 : columns.length)) + d))); } };
  const c = on === null ? null : columns[on];
  return <figure className="chart">
    {series.length > 1 && <ul className="legend">{series.map((s) => <li key={s.key}><i style={{ background: s.colour }} />{t(s.name)}</li>)}</ul>}
    <div className="plot" role="group" tabIndex={0} aria-label={`${title}. ${c ? `${c.full}: ${rs(sum(c))}` : ""}`} onKeyDown={key} onBlur={() => setOn(null)} onPointerLeave={() => setOn(null)}>
      {[1, 0.5, 0].map((k) => <span className="grid" key={k} style={{ bottom: `${k * 100}%` }}><small>{short(top * k, top)}</small></span>)}
      <div className="cols">{columns.map((x, i) => <div key={x.full} className="col" data-on={on === i || undefined} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}><div className="stack">{series.map((s, k) => x.values[k] > 0 && <i key={s.key} style={{ height: `${(x.values[k] / top) * 100}%`, background: s.colour }} />).reverse()}</div></div>)}</div>
      {c && <div className="tip" role="status" style={{ left: `${((on! + 0.5) / columns.length) * 100}%` }} data-side={on! > columns.length * 0.6 ? "left" : undefined}><small>{c.full}</small><b>{rs(sum(c))}</b>{series.length > 1 && series.map((s, k) => <span key={s.key}><i style={{ background: s.colour }} />{t(s.name)} <b>{rs(c.values[k])}</b></span>)}</div>}
    </div>
    <div className="ticks" aria-hidden>{columns.map((x, i) => <span key={x.full}>{i % every === 0 ? x.label : ""}</span>)}</div>
    <details className="as-table"><summary>{t("Table mein dekho")}</summary><div><table><thead><tr><th />{series.map((s) => <th key={s.key}>{t(s.name)}</th>)}{series.length > 1 && <th>{t("Kul")}</th>}</tr></thead><tbody>{columns.map((x) => <tr key={x.full}><th scope="row">{x.full}</th>{x.values.map((v, k) => <td key={series[k].key}>{rs(v)}</td>)}{series.length > 1 && <td>{rs(sum(x))}</td>}</tr>)}</tbody></table></div></details>
  </figure>;
}
