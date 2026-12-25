"use client";

import { useCallback, useMemo, useState } from "react";
import { Guest } from "@/components/app/Frame";
import type { Stack } from "@/components/scene/packs";
import { listen } from "@/components/voice/listen";
import Orb from "@/components/voice/Orb";
import { useRecorder } from "@/components/voice/useRecorder";
import { useLang } from "@/lib/i18n/local";
import { useWorld } from "@/components/world/store";
import { parseCount } from "@/lib/engine/count";
import { LABEL } from "@/lib/engine/loose";
import { matchProduct, normalise } from "@/lib/engine/match";
import type { CountLine } from "@/lib/engine/types";
import { useGoods } from "@/components/app/useGoods";


/** The helper's screen. It has no prices and no bill anywhere. */
export default function Gino({ code }: { code: string }) {
  const { lang, t } = useLang();
  const goods = useGoods();
  const find = useCallback((l: CountLine) => matchProduct(l.spoken, goods).product, [goods]);
  const nameOf = useCallback((l: CountLine) => find(l)?.name ?? l.spoken, [find]);
  const idOf = useCallback((l: CountLine) => find(l)?.id ?? normalise(l.spoken), [find]);
  const [lines, setLines] = useState<CountLine[]>([]);
  const [name, setName] = useState("");
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const stacks = useMemo<Stack[]>(() => lines.slice(0, 6).map((l) => { const p = find(l); return { id: idOf(l), label: nameOf(l).replace(/\s+\d+\s?(kg|g|l|ml)$/i, ""), color: p?.color ?? "#3a6ea5", shape: p?.shape, counted: (l.quantity ?? 0) * (l.unit === "case" ? p?.packSize ?? 1 : 1), billed: 0 }; }), [lines, find, idOf, nameOf]);
  useWorld({ shot: "count", free: "left", stacks, hasBill: false });

  const hear = (text: string) => {
    const fresh = parseCount(text);
    if (!fresh.length) return setNote(t("Samajh nahi aaya. Aise boliye: Surf 18, Maggi 40."));
    setNote("");
    setLines((old) => { const next = [...old]; for (const l of fresh) { const at = next.findIndex((c) => idOf(c) === idOf(l)); if (at >= 0) next[at] = l; else next.push(l); } return next; });
  };
  const { recording, start, stop, level } = useRecorder(async (clip) => {
    setBusy(true);
    try { hear(await listen(clip, lang)); } catch (e) { setNote((e as Error).message); }
    setBusy(false);
  }, setNote);
  const send = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "count", code, body: { name: name.trim(), lines } }) });
      if (r.ok) setSent(true); else setNote((await r.json()).error);
    } catch { setNote(t("Internet nahi mila. Ginti yahin hai, phir se bhejiye.")); }
    setBusy(false);
  };

  if (sent) return <Guest who="Helper"><div className="done-big"><h1>{t("Ginti malik ke paas pahunch gayi.")}</h1><p>{t("Ab bill se milaan malik karenge.")}</p><button type="button" className="btn main" onClick={() => { setSent(false); setLines([]); }}>{t("Doosri ginti")}</button></div></Guest>;
  return (
    <Guest who="Helper">
      <h1>{t("Jo saamne hai, bas woh gino.")}</h1>
      <Orb state={recording ? "listening" : busy ? "thinking" : "idle"} level={level} onPress={() => (recording ? stop() : void start())} label={t("Dabaiye aur giniye")} />
      <form className="type" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { hear(typed); setTyped(""); } }}><input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={`${t("Ya likhiye")}: Surf 18, Maggi 40`} aria-label="Type the count" /><button className="btn quiet">{t("Likho")}</button></form>
      {note && <p className="note" role="alert">{note}</p>}
      {lines.length > 0 && <>
        <ul className="count-list">{lines.map((l, i) => <li key={idOf(l)}><span>{nameOf(l)}{LABEL[l.unit] && <small>{t(LABEL[l.unit]!)}</small>}</span>
          <span className="step"><button type="button" aria-label={`One less ${nameOf(l)}`} onClick={() => setLines((x) => x.map((y, k) => (k === i ? { ...y, quantity: Math.max(0, (y.quantity ?? 0) - 1) } : y)))}>−</button><b>{l.quantity ?? "?"}</b><button type="button" aria-label={`One more ${nameOf(l)}`} onClick={() => setLines((x) => x.map((y, k) => (k === i ? { ...y, quantity: (y.quantity ?? 0) + 1 } : y)))}>+</button></span></li>)}</ul>
        <label className="field">{t("Aapka naam")}<input value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
        <button type="button" className="btn main wide" disabled={busy || !name.trim()} onClick={send}>{t("Malik ko bhejo")}</button></>}
    </Guest>
  );
}
