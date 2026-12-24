"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import Frame from "@/components/app/Frame";
import { usePrefs } from "@/components/app/prefs";
import { useBays } from "@/components/app/useBays";
import { useInbox } from "@/components/app/useInbox";
import type { Stack } from "@/components/scene/packs";
import Orb, { type OrbState } from "@/components/voice/Orb";
import { useRecorder } from "@/components/voice/useRecorder";
import { checkDelivery } from "@/lib/engine/check";
import { parseCount } from "@/lib/engine/count";
import { matchProduct, normalise } from "@/lib/engine/match";
import type { Bill, BillLine, CountLine } from "@/lib/engine/types";
import { listen } from "@/components/voice/listen";
import { useLang } from "@/lib/i18n/local";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { useWorld } from "@/components/world/store";
import { useFeedback } from "@/components/useFeedback";
import { addDelivery, alreadySaved, getBook, getServerBook, makeDelivery, pastRates, subscribe } from "@/lib/shop/book";
import { addExpiry, removeExpiry } from "@/lib/shop/expiry";
import { margins, withPrices } from "@/lib/shop/profit";
import { aboutBill, feedbackLine } from "@/lib/shop/feedback";
import { PRODUCTS, SAMPLE_COUNT } from "@/lib/shop/sample";
import { makeSlip, packSlip } from "@/lib/shop/slip";
import { politeLine, resultLine } from "@/lib/speech/lines";

const rupee = (n: number | null) => (n === null ? "?" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
const COLOURS = ["#2d7a5f", "#7a4bb0", "#b4552b", "#3a6ea5"];
const YES = /(^|\s)(haan|han|haa|yes|theek|हां|हाँ|ठीक)(?=\s|$|[.,।!])/i;

async function shrink(file: Blob, longest = 1600, quality = 0.85): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, longest / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("photo"))), "image/jpeg", quality));
}

const asText = (b: Blob) => new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = fail; r.readAsDataURL(b); });

function NumberBox({ value, label, onChange }: { value: number | null; label: string; onChange: (n: number | null) => void }) {
  return <input className="num" type="number" inputMode="decimal" min={0} aria-label={label} value={value ?? ""} placeholder="?" onChange={(e) => onChange(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))} />;
}

export default function Dukaan() {
  const [products, setProducts] = useState(PRODUCTS);
  const [counts, setCounts] = useState<CountLine[]>([]);
  const [countDone, setCountDone] = useState(false);
  const [bill, setBill] = useState<Bill | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [heard, setHeard] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"" | "voice" | "bill">("");
  const { voice: persona } = usePrefs();
  const { lang, t, show } = useLang();
  const inbox = useInbox();
  const [from, setFrom] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [saved, setSaved] = useState<number | null>(null);
  const [proof, setProof] = useState<string | null>(null);
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const { list: feedback } = useFeedback();
  const { speaking, say, quiet } = useSpeaker(persona === "silent");

  const ready = countDone && !!bill;
  const result = useMemo(() => (ready ? checkDelivery(counts, bill!, products, pastRates(book)) : null), [ready, counts, bill, products, book]);
  const line = useMemo(() => (result ? resultLine(result, products, persona) : null), [result, products, persona]);
  const polite = useMemo(() => (result ? politeLine(result, products) : null), [result, products]);

  const eaten = useMemo(() => (result && saved === null ? margins(book, withPrices(book, products), result.lines.filter((l) => l.product && l.rate !== null && l.lastRate && l.rate > l.lastRate.rate).map((l) => ({ productId: l.product!.id, rate: l.rate! }))).filter((m) => m.lost > 0 && result.lines.some((l) => l.product?.id === m.productId)) : []), [result, saved, book, products]);
  const [dates, setDates] = useState<Record<string, string>>({});
  const [lots, setLots] = useState<Record<string, string>>({});
  // Correcting a date replaces the lot written a moment ago.
  const setDate = (item: string, productId: string, pieces: number | null, date: string) => {
    setDates((d) => ({ ...d, [item]: date }));
    if (date && !/^20\d\d-/.test(date)) return;
    if (lots[item]) removeExpiry(lots[item]);
    const id = date ? addExpiry(productId, date, pieces) : null;
    setLots((x) => ({ ...x, [item]: id ?? "" }));
  };
  const repeat = saved === null && !!bill && alreadySaved(book, bill);
  const complaints = useMemo(() => (ready ? aboutBill(feedback, bill!, products) : []), [ready, feedback, bill, products]);

  const announce = useCallback((nextCounts: CountLine[], nextBill: Bill) => {
    void say(resultLine(checkDelivery(nextCounts, nextBill, products, pastRates(getBook())), products, persona));
  }, [persona, products, say]);

  const save = () => {
    if (!result || !bill || result.payable === null || repeat || saved !== null) return;
    if (!addDelivery(makeDelivery(bill, result, proof))) return setNote(t("Is phone par save nahi hua."));
    setSaved(result.payable);
    void say({ hi: "लिख दिया।", show: "Likh diya." });
  };

  const hear = (text: string) => {
    setHeard(text);
    setNote("");
    if (ready && YES.test(text) && !/\d/.test(text)) return save();
    const fresh = parseCount(text);
    if (!fresh.length) return setNote(t("Ginti samajh nahi aayi. Aise boliye: Surf 18, Maggi 40."));
    // Saying an item again replaces its earlier number.
    const id = (l: CountLine) => matchProduct(l.spoken, products).product?.id ?? normalise(l.spoken);
    const next = [...counts];
    for (const l of fresh) {
      const at = next.findIndex((c) => id(c) === id(l));
      if (at >= 0) next[at] = l; else next.push(l);
    }
    setCounts(next);
    setSaved(null);
    if (ready) announce(next, bill!);
  };

  const { recording, start, stop, level } = useRecorder(async (clip) => {
    setBusy("voice");
    try {
      hear(await listen(clip, lang));
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Phir se boliye.");
    } finally { setBusy(""); }
  }, setNote);

  const readBill = async (file: Blob) => {
    setBusy("bill");
    setNote("");
    try {
      const small = await shrink(file);
      setPhoto((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(small); });
      setProof(await asText(await shrink(small, 700, 0.6)));
      const form = new FormData();
      form.append("photo", new File([small], "bill.jpg", { type: "image/jpeg" }));
      const reply = await fetch("/api/bill", { method: "POST", body: form });
      const body = await reply.json();
      if (!reply.ok) throw new Error(body.error);
      setBill(body.bill);
      setSaved(null);
      if (countDone) announce(counts, body.bill);
      else setNote(t("Bill padh liya. Pehle ginti poori kijiye, phir bill ke number dikhenge."));
    } catch (e) {
      setNote(e instanceof Error && e.message && e.message !== "Failed to fetch" ? e.message : "Photo nahi khuli. Phir se koshish kijiye.");
    } finally { setBusy(""); }
  };

  const finishCount = () => { setCountDone(true); if (bill) announce(counts, bill); };
  const reset = () => { quiet(); setCounts([]); setCountDone(false); setBill(null); setPhoto(null); setProof(null); setHeard(""); setNote(""); setSaved(null); setFrom(null); setDates({}); setLots({}); setProducts(PRODUCTS); };
  const setCount = (i: number, quantity: number | null) => { setSaved(null); setCounts((c) => c.map((l, k) => (k === i ? { ...l, quantity, unit: l.unit === "unknown" ? "piece" : l.unit } : l))); };
  const setLine = (i: number, change: Partial<BillLine>) => { setSaved(null); setBill((b) => b && { ...b, lines: b.lines.map((l, k) => (k === i ? { ...l, ...change } : l)) }); };

  const stacks = useMemo<Stack[]>(() => {
    const map = new Map<string, Stack>();
    const add = (text: string, key: "counted" | "billed", amount: number) => {
      const p = matchProduct(text, products).product;
      const id = p?.id ?? normalise(text);
      const s = map.get(id) ?? { id, label: (p?.name ?? text).replace(/\s+\d+\s?(kg|g|l|ml)$/i, ""), color: p?.color ?? COLOURS[map.size % COLOURS.length], counted: 0, billed: 0 };
      s[key] += amount;
      map.set(id, s);
    };
    const pieces = (l: CountLine | BillLine, text: string) => (l.quantity ?? 0) * (l.unit === "case" ? matchProduct(text, products).product?.packSize ?? 1 : 1);
    counts.forEach((l) => add(l.spoken, "counted", pieces(l, l.spoken)));
    if (ready) bill!.lines.forEach((l) => add(l.text, "billed", pieces(l, l.text) + (l.free ?? 0)));
    return [...map.values()].slice(0, 6);
  }, [counts, bill, ready, products]);

  const bays = useBays(book);
  useWorld({ shot: ready ? "scale" : countDone ? "bill" : "count", free: "left", stacks, hasBill: ready, bays, lit: null });
  const waiting = !counts.length && !countDone ? inbox.counts : [];
  const slipLink = result && bill && result.payable !== null && result.findings.length && inbox.slipCode ? `/parchi/${inbox.slipCode}#${packSlip(makeSlip(bill, result, polite))}` : null;

  const orb: OrbState = recording ? "listening" : busy ? "thinking" : speaking ? "speaking" : "idle";
  const press = () => { if (recording) stop(); else { quiet(); void start(); } };
  const askBox = result?.findings.filter((f) => f.kind === "ask_unit" && f.productId) ?? [];
  const step = saved !== null ? 4 : ready ? 3 : countDone ? 2 : 1;

  const over = (
    <>
      <div className="tags" aria-hidden><span>{t("Aapne gina")}</span><span>{t("Bill mein likha")}</span></div>
      {line && <div key={line.show} className="verdict" data-ok={!result!.findings.length || undefined} role="status"><strong>{t(result!.findings.length ? "Rukiye" : "Sab sahi")}</strong><p>{show(line).replace(/^(Rukiye|Sab sahi hai)\.\s*/, "")}</p></div>}
    </>
  );

  return (
    <Frame tab="/dukaan" over={over}>
      <ol className="steps" aria-label="Steps">{["Count", "Bill", "Farak", "Haan"].map((s, i) => <li key={s} aria-current={step === i + 1 ? "step" : undefined} data-done={step > i + 1 || undefined}>{t(s)}</li>)}</ol>
      {!ready && <h1>{countDone ? t("Ab bill dikhaiye.") : t("Kya kya aaya? Bolkar giniye.")}</h1>}
      <div className="voice">
        <Orb state={orb} level={level} onPress={press} label={ready ? t("“Haan” boliye, ya ginti theek kijiye") : t("Dabaiye aur giniye")} />
        {heard && <p className="heard">“{heard}”</p>}
        {from && <p className="heard">{t("Helper ki ginti")}: {from}</p>}
        {note && <p className="note" role="alert">{note}</p>}
        <form className="type" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { quiet(); hear(typed); setTyped(""); } }}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={`${t("Ya likhiye")}: Surf 18, Maggi 40`} aria-label="Type the count" />
          <button className="btn quiet">{t("Likho")}</button>
        </form>
      </div>

      {waiting.map((c) => <div className="row lift" key={c.id}><div><b>{t("Helper ki ginti")}: {c.body.name}</b><small>{c.body.lines.map((l) => `${l.spoken} ${l.quantity ?? "?"}`).join(", ")}</small></div><button type="button" className="btn quiet" onClick={() => { setCounts(c.body.lines); setFrom(c.body.name); setCountDone(true); if (bill) announce(c.body.lines, bill); }}>{t("Yahi ginti lo")}</button></div>)}

      {!counts.length && !bill && <div className="row"><div><b>{t("Pehli baar?")}</b><small>{t("Sample maal se poora kaam dekhiye.")}</small></div><button type="button" className="btn quiet" onClick={() => hear(SAMPLE_COUNT)}>{t("Sample ginti")}</button></div>}

      {counts.length > 0 && !ready && (
        <section className="block"><h2>{t("Aapki ginti")}</h2>
          <ul className="count-list">{counts.map((l, i) => { const p = matchProduct(l.spoken, products).product; return (
            <li key={`${l.spoken}${i}`}><span>{p?.name ?? l.spoken}{l.unit === "case" && <small>box</small>}</span><NumberBox value={l.quantity} label={`Count of ${p?.name ?? l.spoken}`} onChange={(n) => setCount(i, n)} /><button type="button" className="x" aria-label={`Remove ${l.spoken}`} onClick={() => setCounts((c) => c.filter((_, k) => k !== i))}>×</button></li>
          ); })}</ul>
          {!countDone ? <button type="button" className="btn main wide" onClick={finishCount}>{t("Ginti poori")}</button> : <button type="button" className="btn quiet" onClick={() => setCountDone(false)}>{t("Aur ginna hai")}</button>}
        </section>
      )}

      {(countDone || !counts.length) && !bill && (
        <section className="block">
          <label className={`btn wide file ${countDone ? "main" : "quiet"}`}>{busy === "bill" ? t("Bill padh rahi hoon") : t("Bill ki photo lijiye")}<input type="file" accept="image/*" capture="environment" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readBill(f); }} /></label>
          <button type="button" className="link" disabled={!!busy} onClick={async () => { const r = await fetch("/samples/bill.jpg"); await readBill(await r.blob()); }}>{t("Sample bill lagaiye")}</button>
        </section>
      )}

      {result && bill && (
        <section className="block result"><h2>{bill.supplier ?? "Supplier"} <small>{bill.number}</small></h2>
          <table className="match"><thead><tr><th>{t("Maal")}</th><th>{t("Gina")}</th><th>{t("Bill")}</th><th>{t("Rate")}</th></tr></thead><tbody>
            {result.lines.map((l) => {
              const at = bill.lines.findIndex((b) => (l.product ? matchProduct(b.text, products).product?.id === l.product.id : b.text === l.item));
              const ci = counts.findIndex((c) => (l.product ? matchProduct(c.spoken, products).product?.id === l.product.id : c.spoken === l.item));
              return (
                <tr key={l.item} data-state={l.state}><th scope="row">{l.item}</th>
                  <td><NumberBox label={`Count of ${l.item}`} value={ci >= 0 ? counts[ci].quantity : null} onChange={(n) => (ci >= 0 ? setCount(ci, n) : setCounts((c) => [...c, { spoken: l.item, quantity: n, unit: "piece" }]))} /></td>
                  <td>{at >= 0 ? <NumberBox label={`Billed quantity of ${l.item}`} value={bill.lines[at].quantity} onChange={(n) => setLine(at, { quantity: n })} /> : "–"}</td>
                  <td>{at >= 0 ? <NumberBox label={`Rate of ${l.item}`} value={bill.lines[at].rate} onChange={(n) => setLine(at, { rate: n })} /> : "–"}{l.lastRate && l.rate !== null && l.lastRate.rate !== l.rate && <small>pehle ₹{l.lastRate.rate}</small>}</td></tr>
              );
            })}
          </tbody></table>
          {askBox.map((f) => <label key={f.productId} className="field inline">{f.item}: {t("Ek dabbe mein kitne?")}<NumberBox label={`Pieces in one box of ${f.item}`} value={products.find((p) => p.id === f.productId)?.packSize ?? null} onChange={(n) => setProducts((all) => all.map((p) => (p.id === f.productId ? { ...p, packSize: n || undefined } : p)))} /></label>)}
          <dl className="sum"><div><dt>{t("Bill")}</dt><dd>{rupee(result.billTotal)}</dd></div><div className="big"><dt>{t("Jo maal aaya")}</dt><dd key={result.payable}>{rupee(result.payable)}</dd></div></dl>
          {eaten.map((m) => <p key={m.productId} className="note">{m.item}: {t("rate badha, munafa ghata")} {rupee(m.lost)}. {t("Ab ek par bachega")} {rupee(m.margin)}.</p>)}
          {result.payable === null && <p className="note">{t("Pehle upar ka sawaal poora kijiye. Tab tak rakam nahi bataungi.")}</p>}
          {repeat && <p className="note">{t("Yeh bill pehle se bahi mein hai. Do baar nahi likhungi.")}</p>}
          {saved === null ? <button type="button" className="btn main wide" disabled={result.payable === null || repeat} onClick={save}>{t("Haan, likh do")}: {rupee(result.payable)}</button> : <p className="saved">{t("Likh diya.")} {rupee(saved)} <Link href="/bahi">{t("Bahi mein dekho")}</Link></p>}
          {saved !== null && <div className="block"><h2>{t("Packet ki tareekh likho")}</h2><ul className="count-list">{result.lines.filter((l) => l.product && l.counted).map((l) => <li key={l.item}><span>{l.item}</span><input type="date" aria-label={`${l.item}: ${t("Expiry ki tareekh")}`} value={dates[l.item] ?? ""} onChange={(e) => setDate(l.item, l.product!.id, l.counted, e.target.value)} /></li>)}</ul></div>}
          {polite && <blockquote><p>“{show(polite)}”</p><div className="acts"><button type="button" className="btn quiet" onClick={() => void say(polite)} disabled={persona === "silent"}>{t("Bolkar sunao")}</button>{slipLink && <><Link className="btn quiet" href={slipLink} target="_blank">{t("Parchi dekho")}</Link><button type="button" className="btn quiet" onClick={() => open(`https://wa.me/?text=${encodeURIComponent(`${polite.show}\n${location.origin}${slipLink}`)}`, "_blank", "noopener")}>{t("WhatsApp par bhejo")}</button></>}</div></blockquote>}
          {complaints.length > 0 && <div className="heard-from"><h3>{t("Grahak ne kaha tha")}</h3>{complaints.map((f) => { const l = feedbackLine(f, products); return <div key={f.id}><p>“{f.text}”{f.sample && <small> sample</small>}</p><button type="button" className="link" disabled={persona === "silent"} onClick={() => void say(l)}>{t("Supplier ko sunao")}</button></div>; })}</div>}
          {photo && <details><summary>{t("Bill ki photo")}</summary><Image src={photo} alt="The bill that was read" width={870} height={640} unoptimized /></details>}
        </section>
      )}
      {(counts.length > 0 || bill) && <button type="button" className="link" onClick={reset}>{saved === null ? t("Shuru se") : t("Nayi delivery")}</button>}
      <p className="fine">{t("Sample dukaan. Galti ho sakti hai, paise dene se pehle khud dekhiye. Aadhaar, bank details ya OTP na daalein.")}</p>
    </Frame>
  );
}
