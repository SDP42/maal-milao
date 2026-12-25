"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { shrink } from "@/components/app/photo";
import type { Shop } from "@/lib/agent/tools";
import { useHost } from "@/components/munshi/Host";
import type { Look } from "@/lib/agent/types";
import { useLang } from "@/lib/i18n/local";
import { ahead, raise, scheme } from "@/lib/shop/ahead";
import { addClaim, addPack, broughtBy, canClaim, claimDays, claimText, coldStock, countToday, freshOrder, lastDay, losses, openClaims, setClaim, setClaimDays, shrunk, type Claim, type ClaimKind } from "@/lib/shop/care";
import { between } from "@/lib/shop/events";
import { costAt, margins } from "@/lib/shop/profit";
import { dayOf, setShelf } from "@/lib/shop/till";
import { Card, day, each, Message, Num, rs, send } from "./parts";

type Fill = NonNullable<Look["fill"]>;
const KINDS: [ClaimKind, string][] = [["damage", "Toota ya kharab"], ["expiry", "Expiry paas hai"], ["free", "Free maal nahi mila"]];

function Pick({ shop, value, onChange }: { shop: Shop; value: string; onChange: (id: string) => void }) {
  const { t } = useLang();
  return <label className="num-field"><span>{t("Saamaan")}</span><select value={value} onChange={(e) => onChange(e.target.value)}>{shop.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>;
}

function SchemeCheck({ shop, said }: { shop: Shop; said?: Fill }) {
  const { t } = useLang();
  const [item, setItem] = useState(said?.item ?? shop.products[0].id);
  const [buy, setBuy] = useState<number | undefined>(said?.buy ?? 10);
  const [free, setFree] = useState<number | undefined>(said?.free ?? 1);
  const [sets, setSets] = useState<number | undefined>(said ? 1 : 5);
  const rate = costAt(shop.book, item, shop.now.toISOString());
  const s = useMemo(() => (rate && buy && free !== undefined && sets ? scheme(shop, item, buy, free, rate, sets) : null), [shop, item, buy, free, rate, sets]);
  return <Card title="Scheme leni chahiye?">
    <div className="setup-row"><Pick shop={shop} value={item} onChange={setItem} /><Num label="Kitne khareedo" value={buy} onChange={setBuy} /><Num label="Kitne free" value={free} onChange={setFree} /><Num label="Kitni baar" value={sets} onChange={setSets} /></div>
    {!rate ? <p>{t("Is saamaan ka khareed bill nahi hai, isliye nahi bata sakte.")}</p> : s && <div className="says" data-v={s.verdict}><b>{t(s.verdict === "take" ? "Haan, le sakte hain" : s.verdict === "less" ? "Itna mat lijiye" : "Andaaza nahi hai")}</b>
      <p>{t("Ek piece asal mein")} {each(s.each)} {t("ka padega")}, {rs(s.saves)} {t("bachega")}. {s.days !== null && <>{t("Sab bikne mein")} ~{s.days} {t("din lagenge")}.</>} {s.verdict === "less" && s.better > 0 && <>{t("Ek mahine mein bikne layak")}: {s.better}.</>}</p></div>}
    <p className="fine">{t("Ek mahine mein bik jaye toh haan. Purana shelf ka maal bhi gina hai.")}</p>
  </Card>;
}

const asText = (b: Blob) => new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = fail; r.readAsDataURL(b); });
/** Sends the photo with the words through the phone's own share sheet, so no copy goes to our server. */
async function shareClaim(c: Claim) {
  const bytes = Uint8Array.from(atob(c.photo!.split(",")[1]), (x) => x.charCodeAt(0));
  const files = [new File([bytes], "maal.jpg", { type: "image/jpeg" })];
  if (navigator.canShare?.({ files })) await navigator.share({ files, text: claimText(c) }).catch(() => {});
  else open(send(claimText(c)), "_blank", "noopener");
}

function Claims({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [item, setItem] = useState(shop.products[0].id);
  const [kind, setKind] = useState<ClaimKind>("damage");
  const [pieces, setPieces] = useState("");
  const [note, setNote] = useState("");
  const [bad, setBad] = useState("");
  const [photo, setPhoto] = useState("");
  const open = openClaims(shop.book);
  const today = dayOf(shop.now);
  const until = (c: Claim) => { const by = c.state === "open" ? lastDay(shop.book, c) : null; return by ? { by, days: between(today, by) } : null; };
  const can = canClaim(shop);
  const from = broughtBy(shop.book, item);
  const save = () => {
    const n = Math.floor(Number(pieces)); const p = shop.products.find((x) => x.id === item)!;
    if (!(n > 0) || !from) return setBad(from ? "Kitne piece?" : "Is saamaan ka koi bill nahi hai.");
    const cost = costAt(shop.book, item, shop.now.toISOString());
    const ok = addClaim({ supplier: from.supplier, productId: item, item: p.name, pieces: n, rupees: cost === null ? null : Math.round(cost * n * 100) / 100, kind, ...(note.trim() ? { note: note.trim() } : {}), ...(photo ? { photo } : {}) });
    setBad(ok ? "" : "Phone mein jagah nahi hai."); if (ok) { setPieces(""); setNote(""); setPhoto(""); }
  };
  return <Card title="Supplier se wapas lena hai" wide>
    {can.map((c) => <p key={c.productId} className="note">{c.item} {c.pieces} {t("tareekh se pehle nahi bikenge")} ({day(c.note!)}). {c.rupees !== null && <b>{rs(c.rupees)}</b>} <button type="button" className="btn main small" onClick={() => addClaim(c)}>{t("Claim likho")}</button></p>)}
    {open.length > 0 && <ul className="lines">{open.map((c) => <li key={c.id}>{c.photo && <Image className="claim-photo" src={c.photo} alt={`${c.item}: ${t("photo")}`} width={56} height={56} unoptimized />}<span><b>{c.item} × {c.pieces}</b><small>{c.supplier}, {t(KINDS.find((k) => k[0] === c.kind)![1])}, {t(c.state === "asked" ? "keh diya, milna baaki" : "abhi kehna hai")}</small>{until(c) && <small className={until(c)!.days <= 1 ? "lost" : undefined}>{until(c)!.days < 0 ? t("batane ki tareekh nikal gayi") : `${t("Aakhri din")}: ${day(until(c)!.by)}`}</small>}</span><b className="fig">{c.rupees === null ? "–" : rs(c.rupees)}</b>{c.photo ? <button type="button" className="btn quiet small" onClick={() => void shareClaim(c)}>{t("Photo ke saath bhejo")}</button> : <Message text={claimText(c)} />}{c.state === "open" && <button type="button" className="link" onClick={() => setClaim(c.id, "asked")}>{t("Keh diya")}</button>}<button type="button" className="link" onClick={() => setClaim(c.id, "got")}>{t("Mil gaya")}</button></li>)}</ul>}
    {[...new Set(open.map((c) => c.supplier))].map((s) => <Num key={`${s}${claimDays(shop.book, s)}`} label={`${s}: ${t("kitne din mein batana hota hai?")}`} value={claimDays(shop.book, s) ?? undefined} onChange={(n) => { if (n !== (claimDays(shop.book, s) ?? undefined)) setClaimDays(s, n ? Math.min(90, Math.floor(n)) : null); }} />)}
    <form className="setup-row" onSubmit={(e) => { e.preventDefault(); save(); }}><Pick shop={shop} value={item} onChange={setItem} />
      <label className="num-field"><span>{t("Kya hua?")}</span><select value={kind} onChange={(e) => setKind(e.target.value as ClaimKind)}>{KINDS.map(([k, name]) => <option key={k} value={k}>{t(name)}</option>)}</select></label>
      <label className="num-field"><span>{t("Piece")}</span><input type="number" min={1} step={1} inputMode="numeric" value={pieces} onChange={(e) => setPieces(e.target.value)} /></label>
      {kind !== "damage" && <label className="num-field"><span>{t(kind === "free" ? "Scheme, jaise 10 par 1" : "Tareekh")}</span><input required type={kind === "free" ? "text" : "date"} maxLength={30} value={note} onChange={(e) => setNote(e.target.value)} /></label>}
      {kind !== "free" && <label className="btn quiet small file">{t(photo ? "Photo lag gayi" : "Photo lo")}<input type="file" accept="image/*" capture="environment" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void shrink(f, 640, 0.55).then(asText).then(setPhoto).catch(() => setBad("Photo nahi khuli. Phir se koshish kijiye.")); }} /></label>}
      <button className="btn main small">{t("Likh do")}</button></form>
    {bad && <p role="alert" className="lost">{t(bad)}</p>}
    <p className="fine">{t("Agli delivery ki taiyari mein Munshi yeh claim yaad dilayegi. Supplier maane ya na maane, yeh uska niyam hai.")}</p>
  </Card>;
}

function SpotCount({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [text, setText] = useState<Record<string, string>>({});
  const list = countToday(shop);
  const lost = losses(shop);
  return <Card title="Aaj yeh paanch gin lijiye">
    {list.length ? <ul className="lines">{list.map((c) => <li key={c.productId}><span><b>{c.item}</b><small>{t("Bahi mein")} {c.expected}, {rs(c.worth)}, {c.days} {t("din pehle gina")}</small></span><form className="inline-form" onSubmit={(e) => { e.preventDefault(); const n = Number(text[c.productId]); if (text[c.productId] !== "" && Number.isInteger(n) && n >= 0) setShelf(c.productId, n); }}><input className="num" type="number" min={0} step={1} inputMode="numeric" required aria-label={`${c.item}: ${t("Shelf par kitne?")}`} value={text[c.productId] ?? ""} onChange={(e) => setText((x) => ({ ...x, [c.productId]: e.target.value }))} /><button className="btn quiet small">{t("Gina")}</button></form></li>)}</ul> : <p>{t("Aaj sab gina hua hai.")}</p>}
    {lost.length > 0 && <><h3>{t("30 din mein hisaab se kam")}</h3><ul className="lines">{lost.map((l) => <li key={l.productId}><span>{l.item} × {l.missing}</span><b className="fig" data-loss>{l.rupees === null ? "–" : rs(l.rupees)}</b></li>)}</ul></>}
    <p className="fine">{t("Kam nikalna bikri likhna bhoolne se bhi ho sakta hai. App kisi ka naam nahi leti.")}</p>
  </Card>;
}

function Raise({ shop, said }: { shop: Shop; said?: Fill }) {
  const { t } = useLang();
  const list = margins(shop.book, shop.products).filter((m) => m.margin > 0);
  const [item, setItem] = useState(said?.item ?? list[0]?.productId ?? "");
  const m = list.find((x) => x.productId === item) ?? list[0];
  const [next, setNext] = useState<number | undefined>(said?.price ?? (m ? m.price + 1 : undefined));
  const r = m && next ? raise(m.price, m.cost, next) : null;
  if (!m) return null;
  return <Card title="Daam badhaun toh?">
    <div className="setup-row"><label className="num-field"><span>{t("Saamaan")}</span><select value={m.productId} onChange={(e) => { setItem(e.target.value); }}>{list.map((x) => <option key={x.productId} value={x.productId}>{x.item}</option>)}</select></label><Num label="Naya daam" unit="₹" value={next} onChange={setNext} /></div>
    <p>{t("Abhi ka daam")} {each(m.price)}, {t("ek par bachat")} {each(m.margin)}.</p>
    {r ? <div className="says" data-v="take"><b>{t("Ek par bachat")} {each(r.after)}</b><p>{t("Bikri itni ghate tab tak bhi fayda hai")}: {r.canLose}%. {t("Isse zyada ghati toh nuksaan.")}</p></div> : <p>{t("Abhi ke daam se zyada likhiye.")}</p>}
    <p className="fine">{t("Packet par chhape MRP se upar bechna mana hai.")}</p>
  </Card>;
}

function Fresh() {
  const { t } = useLang();
  const [sold, setSold] = useState("18 22 17 25 19 21 16");
  const [cost, setCost] = useState<number | undefined>(28);
  const [price, setPrice] = useState<number | undefined>(30);
  const [back, setBack] = useState<number | undefined>(20);
  const list = (sold.match(/\d+/g) ?? []).map(Number).slice(-28);
  const f = cost && price ? freshOrder(list, cost, price, back ?? 0) : null;
  return <Card title="Doodh, bread: kal kitna lun?">
    <label className="num-field full"><span>{t("Pichhle dinon mein kitne bike?")}</span><input value={sold} maxLength={160} inputMode="text" onChange={(e) => setSold(e.target.value)} /></label>
    <div className="setup-row"><Num label="Khareed" unit="₹" value={cost} onChange={setCost} /><Num label="Bikri" unit="₹" value={price} onChange={setPrice} /><Num label="Na bike toh kitna wapas?" unit="₹" value={back} onChange={setBack} /></div>
    {f ? <div className="says" data-v="take"><b>{t("Kal")} {f.order} {t("lijiye")}</b><p>{t("Roz ka ausat")} {f.usual}, {t("sabse zyada")} {f.most}. {t("Ek bachne ka nuksaan aur ek kam padne ka nuksaan tolkar yeh nikla hai.")}</p></div> : <p>{t("Kam se kam 4 din ki bikri aur sahi daam likhiye.")}</p>}
    <p className="fine">{t("Jis din jaldi khatam ho gaya tha, us din zyada bik sakta tha.")} {t("Yeh ank udaharan hain, apne likhiye.")}</p>
  </Card>;
}

function Packets({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [item, setItem] = useState(shop.products[0].id);
  const [grams, setGrams] = useState("");
  const [mrp, setMrp] = useState("");
  const list = shrunk(shop);
  const last = (shop.book.packs ?? []).filter((p) => p.productId === item).at(-1);
  return <Card title="Packet chhota toh nahi hua?">
    {list.map((s) => <p key={s.productId} className="note">{s.item}: {s.from.grams} g → {s.to.grams} g, {each(s.from.mrp)} → {each(s.to.mrp)}. {t("Har gram mehenga hua")}: <b>{s.dearer}%</b></p>)}
    <form className="setup-row" onSubmit={(e) => { e.preventDefault(); const [g, m] = [Number(grams), Number(mrp)]; if (g > 0 && m > 0 && addPack(item, g, m)) { setGrams(""); setMrp(""); } }}><Pick shop={shop} value={item} onChange={setItem} />
      <label className="num-field"><span>{t("Gram")}</span><input required type="number" min={1} step="any" value={grams} onChange={(e) => setGrams(e.target.value)} /></label><label className="num-field"><span>MRP</span><input required type="number" min={1} step="any" value={mrp} onChange={(e) => setMrp(e.target.value)} /></label><button className="btn quiet small">{t("Likh do")}</button></form>
    <p className="fine">{last ? `${t("Pichhli baar")}: ${last.grams} g, ${each(last.mrp)}` : t("Naya maal aaye toh packet ka wazan aur MRP likhiye. Agli baar app milayegi.")}</p>
  </Card>;
}

function Power({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [ids, setIds] = useState<string[]>([]);
  const list = coldStock(shop, ids);
  return <Card title="Bijli gayi">
    <fieldset className="chips"><legend>{t("Fridge mein kya hai?")}</legend>{shop.products.map((p) => <label key={p.id}><input type="checkbox" checked={ids.includes(p.id)} onChange={() => setIds((x) => (x.includes(p.id) ? x.filter((i) => i !== p.id) : [...x, p.id]))} />{p.name}</label>)}</fieldset>
    {list.length > 0 && <><p>{t("Pehle ise becho ya baraf par rakho. Khatre mein")}: <b>{rs(list.reduce((n, c) => n + c.worth, 0))}</b></p><ol className="lines">{list.map((c) => <li key={c.productId}><span>{c.item} × {c.pieces}</span><b className="fig">{rs(c.worth)}</b></li>)}</ol></>}
    <p className="fine">{t("App yeh nahi batati ki khaana surakshit hai ya nahi. Shak ho toh mat bechiye.")}</p>
  </Card>;
}

export function Goods({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const { fill } = useHost();
  const said = (mark: string) => (fill?.mark === mark ? { key: fill.key, said: fill.values } : { key: 0 });
  const scheme_ = said("Scheme leni chahiye?");
  const raise_ = said("Daam badhaun toh?");
  const all = useMemo(() => ahead(shop, 30).map((a) => { const month = a.plain.reduce((n, x) => n + x, 0); return { ...a, month: Math.round(month), lasts: month > 0 ? Math.round((a.have / month) * 30) : null }; }).sort((x, y) => (y.lasts ?? 999) - (x.lasts ?? 999)), [shop]);
  return <div className="charts">
    <Claims shop={shop} />
    <SchemeCheck shop={shop} {...scheme_} key={`scheme-${scheme_.key}`} />
    <Card title="Kitne din ka maal pada hai">
      {all.length > 0 && <table className="rows"><thead><tr><th>{t("Saamaan")}</th><th>{t("Hai")}</th><th>{t("Din")}</th><th>{t("Laga paisa")}</th></tr></thead><tbody>{all.map((a) => <tr key={a.productId}><th scope="row">{a.item}<i style={{ width: `${Math.min(100, ((a.lasts ?? 60) / 60) * 100)}%` }} /></th><td>{a.have}</td><td>{a.lasts === null ? "?" : a.lasts > 45 ? <b className="lost">{a.lasts}</b> : a.lasts}</td><td>{a.cost === null ? "?" : rs(a.cost * a.have)}</td></tr>)}</tbody></table>}
      <p className="fine">{t("45 din se zyada ka maal laal dikhta hai. Use abhi mat mangaiye.")}</p>
    </Card>
    <SpotCount shop={shop} />
    <Raise shop={shop} {...raise_} key={`raise-${raise_.key}`} />
    <Fresh />
    <Packets shop={shop} />
    <Power shop={shop} />
  </div>;
}
