"use client";

import { useMemo, useRef, useState } from "react";
import Frame from "@/components/app/Frame";
import { shrink } from "@/components/app/photo";
import { usePrefs } from "@/components/app/prefs";
import { listenFull } from "@/components/voice/listen";
import Orb from "@/components/voice/Orb";
import { useRecorder } from "@/components/voice/useRecorder";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { useWorld, type Bay } from "@/components/world/store";
import type { Stack } from "@/components/scene/packs";
import { yesNo } from "@/lib/agent/talk";
import { useLang } from "@/lib/i18n/local";
import { J, N, T } from "@/lib/i18n/say";
import { openOwn, readOwn } from "@/lib/shop/book";
import { addSaid, askLine, dontKnow, EMPTY, fromBill, makeBook, nextAsk, plainNumber, readFully, readItems, shopName, type Draft, type DraftItem, type Field, type Said } from "@/lib/shop/setup";
import type { Line } from "@/lib/speech/lines";

const KEY = "maal-milao-draft";
const NONE: Stack[] = [];
const COLOURS = ["#1f5fd0", "#f6b80c", "#e2672a", "#c9334a", "#2d7a5f", "#7a4bb0", "#b4552b", "#3a6ea5"];
/** Kept as it is spoken, so a lost connection or a closed browser loses nothing. */
function load(): Draft {
  try { const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Draft | null; if (kept) return kept; } catch { /* starts empty */ }
  return { ...EMPTY, name: readOwn()?.own?.name ?? "" };
}
const both = (a: Line, b: Line): Line => ({ hi: J([a.hi, b.hi], " "), show: `${a.show} ${b.show}` });
const rs = (n: number | null) => (n === null ? "?" : `₹${n}`);

/** Reads back what was written, so a wrong number is heard before it is used. */
function heard(said: Said, d: Draft): Line | null {
  const n = said.items.length + said.money.length;
  if (!n) return null;
  if (said.items.length !== 1 || n > 1) return { hi: T`${n} बातें लिख लीं।`, show: `${n} baatein likh lin.` };
  const i = d.items.find((x) => x.name === said.items[0].name);
  if (!i || i.buy === null || i.sell === null) return { hi: "लिख लिया।", show: "Likh liya." };
  return { hi: T`${N(i.hindi ?? i.name, i.name)}, खरीद ${i.buy}, बिक्री ${i.sell}।`, show: `${i.name}, khareed ${rs(i.buy)}, bikri ${rs(i.sell)}.` };
}

export default function ShuruForm() {
  const [draft, setDraft] = useState(load);
  const [note, setNote] = useState("");
  const [words, setWords] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const { voice, lang } = usePrefs();
  const { t, show } = useLang();
  const { speaking, say, quiet } = useSpeaker(voice === "silent");
  const now = useRef(draft);
  const adding = useMemo(() => !!readOwn(), []);

  const ask = nextAsk(draft);
  const bays = useMemo<Bay[]>(() => draft.items.slice(-8).map((i, k) => ({ id: i.id, label: i.name.replace(/\s+\d+\s?(kg|g|l|ml)$/i, ""), color: COLOURS[k % 8], pieces: i.pieces ?? 0, finished: i.pieces === 0 })), [draft.items]);
  useWorld({ shot: "shelves", free: "left", stacks: NONE, hasBill: false, bays, lit: ask.kind === "field" ? ask.id : null });

  const keep = (next: Draft, first?: Line | null) => {
    now.current = next;
    setDraft(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* stays on screen */ }
    if (first !== undefined) { const q = askLine(nextAsk(next), next); void say(first ? both(first, q) : q); }
  };
  const open = () => {
    if (!openOwn(makeBook(now.current, readOwn()))) return setNote("Is phone par save nahi hua.");
    localStorage.removeItem(KEY);
    // A full load, so nothing from the sample shop stays on screen.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.assign("/aaj");
  };
  const set = (id: string, change: Partial<DraftItem>) => keep({ ...now.current, items: now.current.items.map((i) => (i.id === id ? { ...i, ...change } : i)) });

  const hear = async (text: string) => {
    const d = now.current;
    const a = nextAsk(d);
    setNote("");
    setWords(text);
    if (a.kind === "field") {
      const n = plainNumber(text);
      if (n !== null) return keep({ ...d, items: d.items.map((i) => (i.id === a.id ? { ...i, [a.field]: n } : i)) }, null);
      if (dontKnow(text)) return keep({ ...d, skipped: [...d.skipped, `${a.id}:${a.field}`] }, null);
    }
    if (a.kind === "name") { const name = shopName(text); return name ? keep({ ...d, name }, null) : setNote("Naam samajh nahi aaya. Phir se boliye."); }
    if (a.kind === "money" && (yesNo(text) === "no" || dontKnow(text))) return keep({ ...d, moneyAsked: true }, null);
    if (a.kind === "open" && yesNo(text)) return yesNo(text) === "yes" ? open() : void say({ hi: "जो बदलना हो, बोल दीजिए।", show: "Jo badalna ho, bol dijiye." });
    setBusy(true);
    let said: Said = readItems(text);
    if (!readFully(text, said)) try {
      const r = await fetch("/api/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      if (r.ok) said = (await r.json()).said;
      else if (!said.items.length) setNote((await r.json()).error);
    } catch { if (!said.items.length) setNote("Internet nahi mila. Aise boliye: Surf 1 kilo khareed 120 bikri 140 20 packet."); }
    setBusy(false);
    if (!said.items.length && !said.money.length) return setNote((old) => old || "Samajh nahi aaya. Naam, khareed, bikri aur packet boliye.");
    const next = addSaid(now.current, said);
    keep(next, heard(said, next));
  };
  const { recording, start, stop, level } = useRecorder(async (clip) => {
    setBusy(true);
    try { const { text } = await listenFull(clip, lang); await hear(text); } catch (e) { setNote((e as Error).message); }
    setBusy(false);
  }, setNote);

  const readBill = async (file: File) => {
    setBusy(true); setNote("");
    try {
      const form = new FormData();
      form.append("photo", new File([await shrink(file)], "bill.jpg", { type: "image/jpeg" }));
      const r = await fetch("/api/bill", { method: "POST", body: form });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      const said = fromBill(body.bill);
      const next = addSaid(now.current, said);
      keep(next, heard(said, next));
    } catch (e) { setNote(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Photo nahi pahunchi. Phir se koshish kijiye."); }
    setBusy(false);
  };
  const number = (i: DraftItem, field: Field, label: string) => <label data-ask={(ask.kind === "field" && ask.id === i.id && ask.field === field) || undefined}>{t(label)}<input className="num" type="number" min={0} step="any" inputMode="decimal" value={i[field] ?? ""} placeholder="?" onChange={(e) => set(i.id, { [field]: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })} /></label>;
  const steps = [["Naam", !!draft.name], ["Saamaan", draft.items.length > 0 && ask.kind !== "field"], ["Lena dena", draft.moneyAsked]] as const;

  return (
    <Frame tab="/aaj">
      <ol className="setup-steps">{steps.map(([name, done]) => <li key={name} data-done={done || undefined}>{t(name)}</li>)}</ol>
      <h1 aria-live="polite" key={askLine(ask, draft).hi}>{show(askLine(ask, draft))}</h1>
      <Orb state={recording ? "listening" : busy ? "thinking" : speaking ? "speaking" : "idle"} level={level} onPress={() => { if (recording) stop(); else { quiet(); void start(); } }} label={t("Dabaiye aur boliye")} />
      {words && <p className="you-said">“{words}”</p>}
      {note && <p className="note" role="alert">{t(note)}</p>}
      <form className="type" onSubmit={(e) => { e.preventDefault(); if (typed.trim() && !busy) { quiet(); void hear(typed.trim()); setTyped(""); } }}><input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={600} aria-label={t("Ya likhiye")} placeholder={t("Ya likhiye")} /><button className="btn quiet" disabled={!typed.trim() || busy}>{t("Theek")}</button></form>
      <div className="acts"><button type="button" className="link" onClick={() => void say(askLine(ask, draft))}>{t("Sawaal phir se suno")}</button>
        <label className="btn quiet small">{t("Purane bill ki photo se jodo")}<input type="file" accept="image/*" className="sr" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readBill(f); }} /></label></div>

      {(draft.items.length > 0 || draft.money.length > 0) && <section className="block">
        <h2>{draft.name || t("Aapki dukaan")} <small>{draft.items.length} {t("saamaan")}</small></h2>
        <ul className="setup-items">{draft.items.map((i) => <li key={i.id}><input aria-label={t("Naam")} value={i.name} maxLength={60} onChange={(e) => set(i.id, { name: e.target.value })} />
          <div>{number(i, "buy", "Khareed")}{number(i, "sell", "Bikri")}{number(i, "pieces", "Packet")}<button type="button" className="link" aria-label={`${i.name}: ${t("Hatao")}`} onClick={() => keep({ ...draft, items: draft.items.filter((x) => x.id !== i.id) })}>{t("Hatao")}</button></div>
          {i.buy !== null && i.sell !== null && i.sell < i.buy && <p className="warn">{t("Bikri ka daam khareed se kam hai. Sahi hai?")}</p>}</li>)}</ul>
        {draft.money.length > 0 && <ul className="lines">{draft.money.map((m, k) => <li key={m.side + m.who}><span><b>{m.who}</b><small>{t(m.side === "supplier" ? "Supplier ko dena" : "Grahak se lena")}</small></span><b className="fig">{rs(m.amount)}</b><button type="button" className="link" onClick={() => keep({ ...draft, money: draft.money.filter((_, x) => x !== k) })}>{t("Hatao")}</button></li>)}</ul>}
        <button type="button" className="btn main wide" disabled={!draft.name || !draft.items.some((i) => i.name.trim())} onClick={open}>{t(adding ? "Dukaan mein jodo" : "Meri dukaan kholo")}</button>
      </section>}
      <p className="fine">{t("Sab kuch isi phone mein rehta hai. Phone number, Aadhaar ya bank details mat boliye.")} {t("Jo daam aapne nahi bola, woh khaali rehta hai.")}</p>
    </Frame>
  );
}
