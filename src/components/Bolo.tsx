"use client";

import { useRef, useState } from "react";
import Mangao from "@/components/Mangao";
import { Guest } from "@/components/app/Frame";
import { useLang } from "@/lib/i18n/local";
import { useWorld } from "@/components/world/store";
import { listen } from "@/components/voice/listen";
import Orb from "@/components/voice/Orb";
import { useRecorder } from "@/components/voice/useRecorder";
import { KINDS, KIND_NAMES, type Kind } from "@/lib/shop/feedback";

const NONE: never[] = [];

export default function Bolo({ code }: { code: string }) {
  useWorld({ shot: "door", free: "left", stacks: NONE, hasBill: false });
  const { lang, t } = useLang();
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [item, setItem] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [side, setSide] = useState<"mangao" | "bolo">("mangao");

  const read = async (words: string) => {
    const short = words.trim().slice(0, 300);
    if (short.length < 2) return setNote(t("Pehle boliye ya likhiye."));
    setText(short);
    setNote("");
    setBusy(true);
    try {
      const r = await fetch("/api/feedback/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: short }) });
      const guess = r.ok ? await r.json() : { kind: "other", item: null };
      setKind(guess.kind);
      setItem(guess.item ?? "");
    } catch { setKind("other"); }
    setBusy(false);
  };
  const { recording, start, stop, level } = useRecorder(async (clip) => {
    setBusy(true);
    try { await read(await listen(clip, lang)); } catch (e) { setNote((e as Error).message); setBusy(false); }
  }, setNote);
  const send = async () => {
    setBusy(true);
    setNote("");
    try {
      const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, text, kind, item: item.trim() || null }) });
      if (r.ok) setSent(true); else setNote((await r.json()).error);
    } catch { setNote(t("Internet nahi mila. Phir se bhejiye.")); }
    setBusy(false);
  };

  return (
    <Guest who="Grahak">
      <div className="choose two" role="group">{([["mangao", "Saamaan mangao"], ["bolo", "Baat batao"]] as const).map(([id, name]) => <button type="button" key={id} aria-pressed={side === id} onClick={() => setSide(id)}>{t(name)}</button>)}</div>
      {side === "mangao" ? <Mangao code={code} /> : sent ? <div className="done-big"><h1>{t("Shukriya. Dukaandar tak baat pahunch gayi.")}</h1><button type="button" className="btn main" onClick={() => { setSent(false); setKind(null); setText(""); setItem(""); }}>{t("Aur kuch kehna hai")}</button></div> : <>
        <h1>{t("Kya nahi mila? Kya kharab nikla?")}</h1>
        <Orb state={recording ? "listening" : busy ? "thinking" : "idle"} level={level} onPress={() => (recording ? stop() : void start())} label={t("Dabaiye aur boliye")} />
        <label className="field">{t("Ya likhiye")}<textarea ref={box} value={text} maxLength={300} rows={3} onChange={(e) => { setText(e.target.value); setKind(null); }} /></label>
        {note && <p className="note" role="alert">{note}</p>}
        {kind ? <>
          <fieldset className="kinds"><legend>{t("Yeh kis baare mein hai?")}</legend>{KINDS.map((k) => <label key={k}><input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} /><span>{t(KIND_NAMES[k])}</span></label>)}</fieldset>
          <label className="field">{t("Kaun sa saamaan?")}<input value={item} maxLength={80} onChange={(e) => setItem(e.target.value)} /></label>
          <button type="button" className="btn main wide" disabled={busy || text.trim().length < 2} onClick={send}>{t("Bhej do")}</button>
        </> : <button type="button" className="btn main wide" disabled={busy} onClick={() => read(box.current?.value ?? text)}>{t("Aage badho")}</button>}
        <p className="fine">{t("Aapka naam nahi poocha jaata. Phone number, Aadhaar ya bank details na likhein.")}</p></>}
    </Guest>
  );
}
