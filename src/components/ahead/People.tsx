"use client";

import { useState } from "react";
import type { Shop } from "@/lib/agent/tools";
import { useLang } from "@/lib/i18n/local";
import { creditCheck } from "@/lib/shop/ahead";
import { addPaper, away, papersDue, recordPage, recordText, removePaper } from "@/lib/shop/care";
import { Card, day, Message, rs } from "./parts";

const FLAG = { ok: "Theek hai", watch: "Dhyaan rakhiye", stop: "Pehle purana lijiye" } as const;

export function People({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const credit = creditCheck(shop);
  const gone = away(shop);
  return <div className="charts">
    <Card title="Naya udhaar doon ya nahi?">
      {credit.length ? <table className="rows"><thead><tr><th>{t("Grahak")}</th><th>{t("Baaki")}</th><th>{t("Din")}</th><th>{t("Wapas kiya")}</th></tr></thead><tbody>{credit.map((c) => <tr key={c.customer}><th scope="row">{c.customer}<small data-flag={c.flag}>{t(FLAG[c.flag])}</small></th><td>{rs(c.amount)}</td><td>{c.days}</td><td>{c.paid}%</td></tr>)}</tbody></table> : <p>{t("Kisi grahak par udhaar nahi hai.")}</p>}
      <p className="fine">{t("Niyam: 30 din se purana ho toh ruko. 7 din se purana aur aadhe se kam wapas aaya ho toh dhyaan rakho. Yeh sirf aapki bahi hai, kisi se baanti nahi jati.")}</p>
    </Card>
    <Card title="Jo grahak aana band ho gaye">
      {gone.length ? <ul className="lines">{gone.map((g) => <li key={g.customer}><span><b>{g.customer}</b><small>{t("Pehle har")} {g.every} {t("din mein aate the, ab")} {g.days} {t("din ho gaye")}{g.usual && `. ${t("Aksar")}: ${g.usual}`}</small></span><Message text={`Namaste ${g.customer} ji, bahut din se dukaan par nahi aaye. Kuch chahiye ho toh bataiye, taiyar rakh denge. Dhanyavaad.`} /></li>)}</ul> : <p>{t("Sab purane grahak aa rahe hain.")}</p>}
      <p className="fine">{t("Sirf naam likhe hue grahak. Message aap padhkar khud bhejte hain.")}</p>
    </Card>
  </div>;
}

export function Papers({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [name, setName] = useState("");
  const [until, setUntil] = useState("");
  const r = recordPage(shop);
  const rows: [string, string][] = [["Likhi hui bikri", rs(r.sales)], ["Maal par munafa", rs(r.profit)], ["Grahakon se lena hai", rs(r.lend)], ["Supplier ko dena", rs(r.owe)], ["Kitne din likha", `${r.daysWritten} / ${r.days}`], ["Mile hue bill", String(r.billsKept)], ["Udhaar wapas aaya", r.repaid === null ? "–" : `${r.repaid}%`]];
  const save = () => { const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([recordText(shop)], { type: "text/plain" })), download: `dukaan-record-${r.to}.txt` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  return <div className="charts">
    <Card title="Bank ko dikhane ka record">
      <table className="rows"><tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{t(k)}</th><td>{v}</td></tr>)}</tbody></table>
      <div className="acts"><button type="button" className="btn main small" onClick={save}>{t("Record utaaro")}</button></div>
      <p className="fine">{day(r.from)} – {day(r.to)}. {t("Yeh aapki likhi entry hai, credit score nahi. Loan dena bank ka faisla hai.")}{!shop.book.own && ` ${t("Yeh namoona dukaan hai.")}`}</p>
    </Card>
    <Card title="Licence aur kaante ki tareekh">
      <ul className="lines">{papersDue(shop).map((p) => <li key={p.id}><span><b>{p.name}</b><small>{day(p.until)}, {p.days < 0 ? t("Tareekh nikal gayi") : `${p.days} ${t("din baaki")}`}</small></span><button type="button" className="link" onClick={() => removePaper(p.id)}>{t("Hatao")}</button></li>)}</ul>
      <form className="setup-row" onSubmit={(e) => { e.preventDefault(); if (name.trim() && until && addPaper(name.trim(), until)) { setName(""); setUntil(""); } }}><label className="num-field"><span>{t("Kaunsa kaagaz?")}</span><input required maxLength={40} list="papers" value={name} onChange={(e) => setName(e.target.value)} /><datalist id="papers">{["FSSAI licence", "Kaante ki mohar", "Dukaan licence", "Bima"].map((x) => <option key={x} value={x} />)}</datalist></label><label className="num-field"><span>{t("Aakhri tareekh")}</span><input required type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></label><button className="btn main small">{t("Likh do")}</button></form>
      <p className="fine">{t("Sirf naam aur tareekh likhiye. Licence ka number mat likhiye. 30 din pehle app yaad dilayegi.")}</p>
    </Card>
  </div>;
}
