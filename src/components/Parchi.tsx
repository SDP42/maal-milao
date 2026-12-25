"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Guest } from "@/components/app/Frame";
import { chosen, setPrefs } from "@/components/app/prefs";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { useWorld } from "@/components/world/store";
import { LABEL } from "@/lib/engine/loose";
import { useLang } from "@/lib/i18n/local";
import { ANSWERS, type SlipReply } from "@/lib/shop/inbox";
import { openSlip } from "@/lib/shop/slip";

const rs = (n: number | null) => (n === null ? "?" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
const watch = (l: () => void) => { addEventListener("hashchange", l); return () => removeEventListener("hashchange", l); };
const NONE: never[] = [];

/** What the supplier sees: the difference on one bill, and three ways to answer. */
export default function Parchi({ code }: { code: string }) {
  const hash = useSyncExternalStore(watch, () => location.hash.slice(1), () => null);
  const slip = useMemo(() => (hash === null ? null : openSlip(hash)), [hash]);
  // The page opens in the language the shop chose for him, unless this phone already has its own.
  useEffect(() => { if (slip?.lang && !chosen()) setPrefs({ lang: slip.lang }); }, [slip]);
  const { speaking, say, quiet } = useSpeaker();
  const { t, show } = useLang();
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
    } catch { setNote(t("Internet nahi mila. Phir se bhejiye.")); }
    setState("");
  };

  if (hash === null) return <Guest who="Supplier"><p>&nbsp;</p></Guest>;
  if (!slip) return <Guest who="Supplier"><h1>{t("Yeh parchi khul nahi rahi.")}</h1><p>{t("Link poora copy nahi hua hoga. Dukaandar se dobara mangwaiye.")}</p></Guest>;
  if (state && state !== "busy") return <Guest who="Supplier"><div className="done-big"><h1>{t(ANSWERS[state])}</h1><p>{t("Aapka jawab dukaandar tak pahunch gaya.")}</p></div></Guest>;
  return (
    <Guest who={slip.supplier}>
      <p className="date">{slip.bill ? `${t("Bill")} ${slip.bill}` : t("Bill number nahi")}{slip.date && `, ${slip.date}`}</p>
      <h1>{t("Is bill mein farak hai.")}</h1>
      <table className="match"><thead><tr><th>{t("Maal")}</th><th>{t("Bill")}</th><th>{t("Aaya")}</th><th>{t("Rate")}</th></tr></thead><tbody>{slip.rows.map((r) => <tr key={r.item} data-state={r.billed !== r.counted ? "short" : undefined}><th scope="row">{r.item}{r.unit && <small>{t(LABEL[r.unit]!)}</small>}</th><td>{r.billed ?? "–"}</td><td>{r.counted ?? "–"}{r.back ? <small className="lost">{r.back} {t("wapas")}</small> : null}</td><td>{rs(r.rate)}</td></tr>)}</tbody></table>
      <dl className="sum"><div><dt>{t("Bill")}</dt><dd>{rs(slip.total)}</dd></div>{slip.old?.map((o, i) => <div key={i}><dt>{t("Pehle ka baaki")}: {o.item} × {o.pieces}</dt><dd>−{rs(o.rupees)}</dd></div>)}<div className="big"><dt>{t(slip.old || slip.rows.some((r) => r.back) ? "Ab dene hain" : "Jo maal aaya")}</dt><dd>{rs(slip.payable)}</dd></div></dl>
      {slip.line && <blockquote><p>“{show(slip.line)}”</p><button type="button" className="btn quiet" onClick={() => (speaking ? quiet() : void say(slip.line!))}>{speaking ? "■" : "▶"} {t("Sunao")}</button></blockquote>}
      <label className="field">{t("Kuch kehna hai?")} <input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder={t("Zaroori nahi")} /></label>
      {note && <p className="note" role="alert">{note}</p>}
      <div className="answers">{(Object.keys(ANSWERS) as SlipReply["answer"][]).map((a) => <button key={a} type="button" className={a === "agree" ? "btn main" : "btn quiet"} disabled={state === "busy"} onClick={() => void reply(a)}>{t(ANSWERS[a])}</button>)}</div>
      <p className="fine">{t("Yeh dukaandar ki apni ginti hai, koi ilzaam nahi. Yahan bank details ya OTP na likhein.")}</p>
    </Guest>
  );
}
