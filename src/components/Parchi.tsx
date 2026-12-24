"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Guest } from "@/components/app/Frame";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { useWorld } from "@/components/world/store";
import { ANSWERS, type SlipReply } from "@/lib/shop/inbox";
import { openSlip } from "@/lib/shop/slip";

const rs = (n: number | null) => (n === null ? "?" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
const watch = (l: () => void) => { addEventListener("hashchange", l); return () => removeEventListener("hashchange", l); };
const NONE: never[] = [];

/** What the supplier sees: the difference on one bill, and three ways to answer. */
export default function Parchi({ code }: { code: string }) {
  const hash = useSyncExternalStore(watch, () => location.hash.slice(1), () => null);
  const slip = useMemo(() => (hash === null ? null : openSlip(hash)), [hash]);
  const { speaking, say, quiet } = useSpeaker();
  const [text, setText] = useState("");
  const [state, setState] = useState<"" | "busy" | SlipReply["answer"]>("");
  const [note, setNote] = useState("");
  useWorld({ shot: "tempo", free: "left", stacks: NONE, hasBill: false });

  const reply = async (answer: SlipReply["answer"]) => {
    setState("busy");
    setNote("");
    try {
      const r = await fetch("/api/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "slip", code, body: { bill: slip!.bill, answer, text } }) });
      if (r.ok) return setState(answer);
      setNote((await r.json()).error);
    } catch { setNote("Internet nahi mila. Phir se bhejiye."); }
    setState("");
  };

  if (hash === null) return <Guest who="Supplier"><p>&nbsp;</p></Guest>;
  if (!slip) return <Guest who="Supplier"><h1>Yeh parchi khul nahi rahi.</h1><p>Link poora copy nahi hua hoga. Dukaandar se dobara mangwaiye.</p></Guest>;
  if (state && state !== "busy") return <Guest who="Supplier"><div className="done-big"><h1>{ANSWERS[state]}.</h1><p>Aapka jawab dukaandar tak pahunch gaya.</p></div></Guest>;
  return (
    <Guest who={slip.supplier}>
      <p className="date">Bill {slip.bill || "number nahi"}{slip.date && `, ${slip.date}`}</p>
      <h1>{slip.rows.length === 1 ? "Is bill mein ek farak hai." : `Is bill mein ${slip.rows.length} farak hain.`}</h1>
      <table className="match"><thead><tr><th>Maal</th><th>Bill</th><th>Aaya</th><th>Rate</th></tr></thead><tbody>{slip.rows.map((r) => <tr key={r.item} data-state={r.billed !== r.counted ? "short" : undefined}><th scope="row">{r.item}</th><td>{r.billed ?? "–"}</td><td>{r.counted ?? "–"}</td><td>{rs(r.rate)}</td></tr>)}</tbody></table>
      <dl className="sum"><div><dt>Bill</dt><dd>{rs(slip.total)}</dd></div><div className="big"><dt>Jo maal aaya</dt><dd>{rs(slip.payable)}</dd></div></dl>
      {slip.line && <blockquote><p>“{slip.line.show}”</p><button type="button" className="btn quiet" onClick={() => (speaking ? quiet() : void say(slip.line!))}>{speaking ? "Bas" : "Sunao"}</button></blockquote>}
      <label className="field">Kuch kehna hai? <input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="Zaroori nahi" /></label>
      {note && <p className="note" role="alert">{note}</p>}
      <div className="answers">{(Object.keys(ANSWERS) as SlipReply["answer"][]).map((a) => <button key={a} type="button" className={a === "agree" ? "btn main" : "btn quiet"} disabled={state === "busy"} onClick={() => void reply(a)}>{ANSWERS[a]}</button>)}</div>
      <p className="fine">Yeh dukaandar ki apni ginti hai, koi ilzaam nahi. Yahan bank details ya OTP na likhein.</p>
    </Guest>
  );
}
