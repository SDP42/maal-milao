"use client";

import { useState } from "react";
import { useHost } from "@/components/munshi/Host";
import { matchProduct } from "@/lib/engine/match";
import { useLang } from "@/lib/i18n/local";
import { suppliersOf } from "@/lib/shop/book";
import { addDeal, dealText, dropDeal, measureOfItem, openDeals, terms } from "@/lib/shop/deals";

const EMPTY = { who: "", item: "", rate: "", buy: "", free: "", ordered: "" };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

/** What suppliers said by mouth, kept until their bill comes. Speaking it to Munshi does the same as this form. */
export default function Tay() {
  const { shop } = useHost();
  const { t, show } = useLang();
  const [f, setF] = useState(EMPTY);
  const [note, setNote] = useState("");
  const list = openDeals(shop.book);
  const box = (key: keyof typeof EMPTY, more: React.InputHTMLAttributes<HTMLInputElement>) => <input value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...more} />;
  const number = (key: keyof typeof EMPTY, label: string) => box(key, { type: "number", min: 0, step: "any", inputMode: "decimal", "aria-label": label });
  const save = () => {
    const p = matchProduct(f.item, shop.products).product;
    const n = (x: string) => (Number(x) > 0 ? Number(x) : null);
    const deal = { supplier: f.who.trim(), productId: p?.id ?? null, item: p?.name ?? f.item.trim(), rate: n(f.rate), unit: measureOfItem(shop.book, p?.id ?? null, p?.name ?? f.item), buy: n(f.free) ? n(f.buy) : null, free: n(f.buy) ? n(f.free) : null, ordered: n(f.ordered) };
    if (deal.rate === null && deal.buy === null && deal.ordered === null) return setNote(t("Rate, free ya ginti mein se kuch ek likhiye."));
    setNote(addDeal(deal) ? "" : t("Save nahi hua."));
    setF({ ...EMPTY, who: f.who });
  };
  return (
    <div className="tay" data-mark="deals">
      {list.length ? <ul>{list.map((d) => <li key={d.id}><div><b>{d.item}</b><small>{d.supplier}, {day(d.at)}</small><span>{show(terms(d))}</span></div>
        <div className="acts"><button type="button" className="btn quiet small" onClick={() => open(`https://wa.me/?text=${encodeURIComponent(dealText(d))}`, "_blank", "noopener")}>{t("WhatsApp par pakka karo")}</button><button type="button" className="x" aria-label={`${t("Hatao")}: ${d.item}`} onClick={() => dropDeal(d.id)}>×</button></div></li>)}</ul>
        : <p>{t("Supplier phone par jo rate ya free bole, boliye: “Gupta ne Surf 118 bola”. Bill aane par main milaungi.")}</p>}
      <details><summary>{t("Likhkar jodo")}</summary>
        <form onSubmit={(e) => { e.preventDefault(); save(); }}>
          <label className="field">{t("Supplier")}{box("who", { required: true, maxLength: 60, list: "tay-who" })}</label>
          <label className="field">{t("Kaun sa saamaan?")}{box("item", { required: true, maxLength: 60, list: "tay-item" })}</label>
          <datalist id="tay-who">{suppliersOf(shop.book).map((s) => <option key={s} value={s} />)}</datalist>
          <datalist id="tay-item">{shop.products.map((p) => <option key={p.id} value={p.name} />)}</datalist>
          <label className="field inline">{t("Ek ka rate")}{number("rate", t("Ek ka rate"))}</label>
          <div className="field inline"><span>{t("Kitne par kitne free")}</span><span className="pair">{number("buy", t("Kitne par"))}<i aria-hidden>+</i>{number("free", t("Kitne free"))}</span></div>
          <label className="field inline">{t("Kitne mangaye")}{number("ordered", t("Kitne mangaye"))}</label>
          {note && <p className="note" role="alert">{note}</p>}
          <button className="btn main wide">{t("Likh do")}</button>
        </form></details>
    </div>
  );
}
