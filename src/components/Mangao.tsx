"use client";

import { useState } from "react";
import { listen } from "@/components/voice/listen";
import Orb from "@/components/voice/Orb";
import { useRecorder } from "@/components/voice/useRecorder";
import { isLoose, LABEL } from "@/lib/engine/loose";
import { useLang } from "@/lib/i18n/local";
import { useGoods } from "@/components/app/useGoods";
import { wantsIn, type Want } from "@/lib/shop/inbox";

/** The customer says what to keep ready. The shop decides; nothing is paid here. */
export default function Mangao({ code }: { code: string }) {
  const { lang, t } = useLang();
  const goods = useGoods();
  const [wants, setWants] = useState<Want[]>([]);
  const [typed, setTyped] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const add = (text: string) => {
    const fresh = wantsIn(text, goods);
    if (!fresh.length) return setNote("Samajh nahi aaya. Aise boliye: do Maggi, ek Surf.");
    setNote("");
    setWants((old) => { const next = [...old]; for (const w of fresh) { const at = next.findIndex((x) => x.item === w.item); if (at >= 0) next[at] = w; else next.push(w); } return next.slice(0, 30); });
  };
  const { recording, start, stop, level } = useRecorder(async (clip) => {
    setBusy(true);
    try { add(await listen(clip, lang)); } catch (e) { setNote((e as Error).message); }
    setBusy(false);
  }, setNote);
  const send = async () => {
    setBusy(true); setNote("");
    try {
      const r = await fetch("/api/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "order", code, body: { name: name.trim(), lines: wants } }) });
      if (r.ok) setSent(true); else setNote((await r.json()).error);
    } catch { setNote("Internet nahi mila. Phir se bhejiye."); }
    setBusy(false);
  };
  /** Half a kilo at a time for loose goods, one at a time for the rest. */
  const step = (i: number, by: 1 | -1) => setWants((all) => all.flatMap((x, k) => {
    if (k !== i) return [x];
    const n = x.unit ? x.amount! + by * (isLoose(x.unit) ? 0.5 : 1) : x.pieces + by;
    return n <= 0 ? [] : [x.unit ? { ...x, amount: Math.min(1000, n) } : { ...x, pieces: Math.min(200, n) }];
  }));

  if (sent) return <div className="done-big"><h1>{t("Order dukaan tak pahunch gaya.")}</h1><p>{t("Counter par apna naam bata dijiye. Paise wahin dene hain.")}</p><button type="button" className="btn main" onClick={() => { setSent(false); setWants([]); }}>{t("Aur mangana hai")}</button></div>;
  return (
    <>
      <h1>{t("Kya chahiye? Bol dijiye.")}</h1>
      <Orb state={recording ? "listening" : busy ? "thinking" : "idle"} level={level} onPress={() => (recording ? stop() : void start())} label={t("Dabaiye aur boliye")} />
      <form className="type" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { add(typed); setTyped(""); } }}><input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={200} aria-label={t("Ya likhiye")} placeholder={`${t("Ya likhiye")}: 2 Maggi, 1 Surf`} /><button className="btn quiet">{t("Jodo")}</button></form>
      {note && <p className="note" role="alert">{t(note)}</p>}
      {wants.length > 0 && <>
        <ul className="count-list">{wants.map((w, i) => <li key={w.item}><span>{w.item}</span><span className="step"><button type="button" aria-label={`${w.item} −1`} onClick={() => step(i, -1)}>−</button><b>{w.unit ? `${w.amount} ${t(LABEL[w.unit]!)}` : w.pieces}</b><button type="button" aria-label={`${w.item} +1`} onClick={() => step(i, 1)}>+</button></span></li>)}</ul>
        <label className="field">{t("Kis naam se pukaarein?")}<input value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
        <button type="button" className="btn main wide" disabled={busy || !name.trim()} onClick={send}>{t("Dukaan ko bhejo")}</button></>}
      <p className="fine">{t("Sirf naam likhiye. Phone number, pata ya bank details nahi chahiye. Yahan paise nahi kat-te.")}</p>
    </>
  );
}
