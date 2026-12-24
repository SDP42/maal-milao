"use client";

import { useMemo, useState } from "react";
import { Columns, type Series } from "@/components/dashboard/Chart";
import type { Shop } from "@/lib/agent/tools";
import { useLang } from "@/lib/i18n/local";
import { ahead, eventPlans, planOf } from "@/lib/shop/ahead";
import { broughtBy } from "@/lib/shop/care";
import { addDays, buying, CATEGORY, EVENTS, isLong, START_EXTRA } from "@/lib/shop/events";
import { dayOf } from "@/lib/shop/till";
import { Card, day, Message, rs, setPlan } from "./parts";

const TWO: Series[] = [{ key: "plain", name: "Roz ki bikri", colour: "#1a8a70" }, { key: "extra", name: "Tyohaar ki badhat", colour: "#d98200" }];
const REGIONS = [...new Set(EVENTS.flatMap((e) => e.regions))].filter((r) => r !== "all").sort();
const FAITHS = [...new Set(EVENTS.flatMap((e) => (e.faith ? [e.faith] : [])))].sort();
const KIND: Record<string, string> = { festival: "Tyohaar", fast: "Vrat", national: "Chhutti", season: "Mausam", sport: "Khel" };
const DAYS = 30;

export function Events({ shop }: { shop: Shop }) {
  const { t, lang } = useLang();
  const plan = planOf(shop.book);
  const [extra, setExtra] = useState(plan.extra ?? START_EXTRA);
  const all = useMemo(() => ahead(shop, DAYS), [shop]);
  const list = useMemo(() => eventPlans(shop, 60), [shop]);
  const [open, setOpen] = useState<string | null>(null);
  const today = dayOf(shop.now);
  const columns = Array.from({ length: DAYS }, (_, i) => {
    const d = addDays(today, i);
    const plain = all.reduce((n, a) => n + a.plain[i] * (a.price ?? 0), 0);
    const names = list.filter((e) => !e.long && d >= buying(e.event).from && d <= buying(e.event).to).map((e) => e.event.name);
    return { label: day(d), full: `${day(d)}${names.length ? ` · ${names.slice(0, 2).join(", ")}` : ""}`, values: [plain, all.reduce((n, a) => n + a.daily[i] * (a.price ?? 0), 0) - plain] };
  });
  const learned = [...new Set(all.flatMap((a) => a.learned))];
  const more = columns.reduce((n, c) => n + c.values[1], 0);
  return <div className="charts">
    <Card title="Agle 30 din ki bikri ka andaaza" wide>
      {all.length > 0 && <><p className="grand">{rs(columns.reduce((n, c) => n + c.values[0] + c.values[1], 0))}{more > 0 && <small> {t("isme tyohaar ki badhat")} {rs(more)}</small>}</p><Columns title={t("Agle 30 din ki bikri ka andaaza")} series={TWO} columns={columns} /></>}
      <div className="setup-row">
        <label className="range"><span>{t("Tyohaar par kitna zyada maanein?")} <b>+{extra}%</b></span><input type="range" min={0} max={100} step={5} value={extra} onChange={(e) => setExtra(Number(e.target.value))} onPointerUp={() => setPlan({ extra })} onKeyUp={() => setPlan({ extra })} onBlur={() => setPlan({ extra })} /></label>
        <label className="num-field"><span>{t("Aapka rajya")}</span><select value={plan.region ?? ""} onChange={(e) => setPlan({ region: e.target.value || undefined })}><option value="">{t("Poora Bharat")}</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
      </div>
      <fieldset className="chips"><legend>{t("Aapke grahak kaun se tyohaar manate hain?")}</legend>{FAITHS.map((f) => { const on = !plan.faiths?.length || plan.faiths.includes(f); return <label key={f}><input type="checkbox" checked={on} onChange={() => { const now = plan.faiths?.length ? plan.faiths : FAITHS; const next = on ? now.filter((x) => x !== f) : [...now, f]; setPlan({ faiths: next.length === FAITHS.length ? [] : next.length ? next : now }); }} />{f}</label>; })}</fieldset>
      <p className="fine">{learned.length ? `${t("Aapki purani bikri se seekha")}: ${learned.slice(0, 4).join(", ")}. ` : ""}{t("Badhat aapki maani hui hai, kisi ne napi nahi. Har tyohaar ke baad app aapki asli bikri se ise sudharti hai.")}</p>
    </Card>
    <Card title="Aage ke din" wide>
      <ul className="days">{list.map((e) => { const buy = e.items.filter((i) => i.order > 0); const who = buy[0] && broughtBy(shop.book, buy[0].productId)?.supplier; const name = lang === "hi-IN" ? e.event.name_hi : e.event.name; return <li key={e.event.id} data-kind={e.event.kind}>
        <button type="button" aria-expanded={open === e.event.id} onClick={() => setOpen(open === e.event.id ? null : e.event.id)}><time dateTime={e.event.start}><b>{day(e.event.start).split(" ")[0]}</b>{day(e.event.start).split(" ")[1]}</time><span><b>{name}</b><small>{t(KIND[e.event.kind])}, {e.days <= 0 ? t("abhi chal raha hai") : `${e.days} ${t("din mein")}`}{e.event.moon && `, ${t("chaand par nirbhar")}`}</small></span>{buy.length > 0 && <em>{buy.length} {t("cheez mangaiye")}</em>}</button>
        {open === e.event.id && <div>
          {e.long ? <p>{t("Yeh lamba mausam hai. Roz ka andaaza ise apne aap pakadta hai.")}</p> : e.items.length > 0 ? <><table className="rows"><thead><tr><th>{t("Saamaan")}</th><th>{t("Hai")}</th><th>{t("Bikega")}</th><th>{t("Mangaiye")}</th></tr></thead><tbody>{e.items.map((i) => <tr key={i.productId}><th scope="row">{i.item}</th><td>{i.have}</td><td>{i.need}{i.extra > 0 && ` (+${i.extra})`}</td><td><b>{i.order || "–"}</b></td></tr>)}</tbody></table>
            {buy.length > 0 && <div className="acts"><p>{e.late ? t("Aaj hi order kijiye") : `${t("Order ki aakhri tareekh")}: ${day(e.orderBy)}`}</p><Message text={`Namaste${who ? ` ${who}` : ""}, ${e.event.name} ke liye yeh maal chahiye:\n${buy.map((i) => `${i.item}: ${i.order}`).join("\n")}\nDhanyavaad.`} label="Order ka message" /></div>}</> : <p>{t("Aapki list ka koi maal is din khaas nahi badhta.")}</p>}
          {e.missing.length > 0 && <p><b>{t("Log yeh bhi khareedte hain, par aapki list mein nahi hai")}:</b> {e.missing.map((c) => t(CATEGORY[c] ?? c)).join(", ")}</p>}
          {e.event.down.length > 0 && <p><b>{t("Yeh kam bik sakta hai")}:</b> {e.event.down.map((c) => t(CATEGORY[c] ?? c)).join(", ")}</p>}
          <p className="fine"><a className="link" href={e.event.source} target="_blank" rel="noreferrer">{t("Tareekh kahan se aayi")}</a></p>
        </div>}</li>; })}</ul>
      {!list.length && <p>{t("Agle do mahine mein kuch nahi likha hai.")}</p>}
      {list.some((e) => isLong(e.event)) && <p className="fine">{t("Mausam jaise shaadi ya barsaat sirf yaad dilane ke liye hain.")}</p>}
    </Card>
  </div>;
}
