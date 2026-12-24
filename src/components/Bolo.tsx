"use client";

import { useRef, useState } from "react";
import { listen } from "@/components/voice/listen";
import Orb from "@/components/voice/Orb";
import { useRecorder } from "@/components/voice/useRecorder";
import { KINDS, KIND_NAMES, type Kind } from "@/lib/shop/feedback";

export default function Bolo({ code }: { code: string }) {
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [item, setItem] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);

  const read = async (words: string) => {
    const short = words.trim().slice(0, 300);
    if (short.length < 2) return setNote("Pehle boliye ya likhiye.");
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
    try { await read(await listen(clip)); } catch (e) { setNote((e as Error).message); setBusy(false); }
  }, setNote);
  const send = async () => {
    setBusy(true);
    setNote("");
    try {
      const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, text, kind, item: item.trim() || null }) });
      if (r.ok) setSent(true); else setNote((await r.json()).error);
    } catch { setNote("Internet nahi mila. Phir se bhejiye."); }
    setBusy(false);
  };

  return (
    <main className="bolo">
      <div className="bolo-box">
        <h1 lang="hi">बोलो ग्राहक जी</h1>
        {sent ? <><p className="big-line">Shukriya. Dukaandar tak baat pahunch gayi.</p><button type="button" className="sign" onClick={() => { setSent(false); setKind(null); setText(""); setItem(""); }}>Aur kuch kehna hai</button></> : <>
          <p className="big-line">Kya nahi mila? Kya kharab nikla? Bol dijiye.</p>
          <Orb state={recording ? "listening" : busy ? "thinking" : "idle"} level={level} onPress={() => (recording ? stop() : void start())} label="Dabaiye aur boliye" />
          <label className="field">Ya type kijiye<textarea ref={box} value={text} maxLength={300} rows={3} onChange={(e) => { setText(e.target.value); setKind(null); }} /></label>
          {note && <p className="note" role="alert">{note}</p>}
          {kind ? <>
            <fieldset><legend>Yeh kis baare mein hai?</legend>{KINDS.map((k) => <label key={k}><input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} /><span>{KIND_NAMES[k]}</span></label>)}</fieldset>
            <label className="field">Kaun sa saamaan?<input value={item} maxLength={80} onChange={(e) => setItem(e.target.value)} /></label>
            <button type="button" className="sign" disabled={busy || text.trim().length < 2} onClick={send}>Bhej do</button>
          </> : <button type="button" className="sign" disabled={busy} onClick={() => read(box.current?.value ?? text)}>Aage badho</button>}
          <p className="fine">Aapka naam nahi poocha jaata. Phone number, Aadhaar ya bank details na likhein.</p></>}
      </div>
    </main>
  );
}
