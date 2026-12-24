"use client";

import { useMemo, useState } from "react";
import type { Shop } from "@/lib/agent/tools";
import { useHost } from "@/components/munshi/Host";
import { useLang } from "@/lib/i18n/local";
import { basket, cashAhead, payFirst, planOf } from "@/lib/shop/ahead";
import { confirmUpi, unconfirmed } from "@/lib/shop/care";
import { saleTotal } from "@/lib/shop/till";
import { Card, day, Num, rs, setPlan } from "./parts";

/** Money in hand for each day. Below the line means it has run out. */
function CashLine({ days }: { days: { day: string; left: number; pays: string[]; in: number; out: number }[] }) {
  const { t } = useLang();
  const [on, setOn] = useState<number | null>(null);
  const [W, H, P] = [640, 220, 16];
  const [lo, hi] = [Math.min(0, ...days.map((d) => d.left)), Math.max(1, ...days.map((d) => d.left))];
  const x = (i: number) => P + (i / (days.length - 1)) * (W - 2 * P);
  const y = (n: number) => P + ((hi - n) / (hi - lo)) * (H - 2 * P);
  const low = days.reduce((a, d, i) => (d.left < days[a].left ? i : a), 0);
  const at = on ?? low;
  return <figure className="cash-line"><div role="group" tabIndex={0} aria-label={`${t("Haath mein paisa")}. ${day(days[at].day)}: ${rs(days[at].left)}`} onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); setOn(Math.min(days.length - 1, Math.max(0, at + d))); } }} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOn(Math.min(days.length - 1, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (days.length - 1))))); }} onPointerLeave={() => setOn(null)}>
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden><line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="#64736f" strokeDasharray="4 5" /><line x1={x(at)} x2={x(at)} y1={P} y2={H - P} stroke="#c9d3cf" /><polyline points={days.map((d, i) => `${x(i)},${y(d.left)}`).join(" ")} fill="none" stroke="#1a8a70" strokeWidth="3" strokeLinejoin="round" />{days.map((d, i) => d.pays.length > 0 && <circle key={d.day} cx={x(i)} cy={y(d.left)} r="6" fill="#d98200" stroke="#fff" strokeWidth="2" />)}<circle cx={x(at)} cy={y(days[at].left)} r="6" fill={days[at].left < 0 ? "#b3261e" : "#1a8a70"} stroke="#fff" strokeWidth="2" /></svg></div>
    <figcaption><b>{day(days[at].day)}: {rs(days[at].left)}</b> <span>+{rs(days[at].in)} {t("aayega")}, {rs(days[at].out)} {t("jayega")}{days[at].pays.length > 0 && ` (${days[at].pays.join(", ")})`}{on === null && `. ${t("Sabse kam wala din")}`}</span></figcaption>
    <details className="as-table"><summary>{t("Table mein dekho")}</summary><div><table><thead><tr><th>{t("Din")}</th><th>{t("Aayega")}</th><th>{t("Jayega")}</th><th>{t("Bachega")}</th></tr></thead><tbody>{days.map((d) => <tr key={d.day}><th scope="row">{day(d.day)}</th><td>{rs(d.in)}</td><td>{rs(d.out)}</td><td>{rs(d.left)}</td></tr>)}</tbody></table></div></details></figure>;
}

export function Money({ shop }: { shop: Shop }) {
  const { fill } = useHost();
  // Figures said aloud land in the boxes, so the screen shows the same sum that is being spoken.
  return <MoneyCards key={fill?.values.budget ? fill.key : "own"} shop={shop} start={fill?.values.budget ?? 5000} />;
}
function MoneyCards({ shop, start }: { shop: Shop; start: number }) {
  const { t } = useLang();
  const plan = planOf(shop.book);
  // Typing keeps its own box. A figure written by voice starts the box again.
  const { m } = useHost();
  const heardCash = m.wrote;
  const [budget, setBudget] = useState<number | undefined>(start);
  const cash = useMemo(() => cashAhead(shop), [shop]);
  const pay = useMemo(() => payFirst(shop), [shop]);
  const best = useMemo(() => (budget && shop.model ? basket(shop, budget) : null), [shop, budget]);
  const upi = unconfirmed(shop);
  return <div className="charts">
    <Card title="Do hafte ka paisa" wide>
      <div className="setup-row"><Num key={`cash-${heardCash}`} label="Abhi haath mein kitna hai?" unit="₹" value={plan.cash} onChange={(cash) => setPlan({ cash })} /><Num label="Roz ka kharcha, ghar samet" unit="₹" value={plan.spend} onChange={(spend) => setPlan({ spend })} /></div>
      {cash ? <><p className={cash.short ? "note bad" : "note"}>{cash.short ? `${day(cash.short.day)} ${t("ko paisa kam padega. Itna chahiye hoga")}: ${rs(-cash.lowest.left)}` : `${t("Paisa poora padega. Sabse kam")}: ${rs(cash.lowest.left)}, ${day(cash.lowest.day)}`}</p><CashLine days={cash.days} /><p className="fine">{t("Khatam hua maal pichhle rate par dobara khareedna maana hai. Udhaar ki bikri ismein nahi hai.")} {t("Nakad aur UPI ka hissa")}: {Math.round(cash.share * 100)}%</p></> : <p>{t("Haath ka paisa likhiye, phir agle 14 din dikhenge.")}</p>}
    </Card>
    <Card title="Itne paise mein kya mangaun?">
      <Num label="Aaj order par kitna lagana hai?" unit="₹" value={budget} onChange={setBudget} />
      {best && (best.buys.length ? <><table className="rows"><thead><tr><th>{t("Saamaan")}</th><th>{t("Piece")}</th><th>{t("Lagega")}</th><th>{t("Kamai")}</th></tr></thead><tbody>{best.buys.map((b) => <tr key={b.productId}><th scope="row">{b.item}</th><td>{b.pieces}</td><td>{rs(b.cost)}</td><td>~{rs(b.earns)}</td></tr>)}</tbody><tfoot><tr><th scope="row">{t("Kul")}</th><td /><td>{rs(best.spent)}</td><td>~{rs(best.earns)}</td></tr></tfoot></table>{best.left.length > 0 && <p>{t("Is paise mein nahi aaya")}: {best.left.join(", ")}</p>}</> : <p>{t("Is paise mein 10 din ke liye kuch lena zaroori nahi hai.")}</p>)}
      {best && best.unknown.length > 0 && <p>{t("Inka khareed bill nahi hai")}: {best.unknown.join(", ")}</p>}
      <p className="fine">{t("Har tarah ka milaap dekhkar sabse zyada kamai wala chuna hai. Sirf poore dibbe, aur 10 din mein jitna bik sake.")}</p>
    </Card>
    <Card title="Pehle kise dena hai">
      {pay.length ? <ol className="lines">{pay.map((p) => <li key={p.supplier}><span><b>{p.supplier}</b><small>{p.days === null ? t("Tareekh nahi likhi") : p.days < 0 ? t("Tareekh nikal gayi") : p.days === 0 ? t("Aaj") : `${p.days} ${t("din mein")}`}{p.can !== null && `, ${t(p.can ? "haath ke paise se ho jayega" : "abhi paisa kam hai")}`}</small></span><b className="fig" data-loss={p.can === false || undefined}>{rs(p.amount)}</b></li>)}</ol> : <p>{t("Kisi supplier ka kuch baaki nahi hai.")}</p>}
    </Card>
    <Card title="UPI aaya ya nahi?" wide>
      {upi.length ? <><ul className="lines">{upi.map((s) => <li key={s.id}><span><b>{s.lines.map((l) => `${l.item} × ${l.pieces}`).join(", ")}</b><small>{new Date(s.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</small></span><b className="fig">{rs(saleTotal(s))}</b><button type="button" className="btn quiet small" onClick={() => confirmUpi([s.id])}>{t("Paisa aa gaya")}</button></li>)}</ul>{upi.length > 1 && <button type="button" className="btn main small" onClick={() => confirmUpi(upi.map((s) => s.id))}>{t("Sab aa gaye")}</button>}</> : <p>{t("Sab UPI bikri pakki hai.")}</p>}
      <p className="fine">{t("Grahak ka screenshot saboot nahi hai. Sound box suniye ya apni bank app dekhiye.")}</p>
    </Card>
  </div>;
}
