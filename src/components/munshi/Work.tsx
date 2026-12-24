"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n/local";
import { JOBS, type StepState } from "@/lib/agent/jobs";
import { JOB_IDS, type JobId } from "@/lib/agent/types";
import type { Run } from "@/lib/shop/book";
import type { Live } from "./useMunshi";

const MARK: Record<StepState, string> = { wait: "", now: "", ask: "?", done: "✓", left: "–", failed: "!" };
const SAID: Record<StepState, string> = { wait: "Baaki", now: "Ho raha hai", ask: "Aapki haan chahiye", done: "Ho gaya", left: "Chhod diya", failed: "Nahi ho paya" };

/** The steps of the automation that is running, each shown as it really stands. */
export function Work({ live, onStop, onClose }: { live: Live; onStop: () => void; onClose: () => void }) {
  const { t } = useLang();
  const ready = live.steps.flatMap((s) => (s.state === "done" ? s.out?.ready ?? [] : []));
  return (
    <div className="work" data-over={live.over ?? undefined}>
      <div className="work-top"><h2>{t(live.name)}</h2>{live.over ? <button type="button" className="link" onClick={onClose}>{t("Hatao")}</button> : <button type="button" className="btn light small" onClick={onStop}>{t("Ruko")}</button>}</div>
      <ol>{live.steps.map((s, i) => <li key={i} data-state={s.state}><i aria-hidden>{MARK[s.state]}</i><span>{t(s.name)}<small className="sr">, {t(SAID[s.state])}</small></span>{s.out && s.state !== "wait" && s.out.result !== s.out.say.show && <b>{t(s.out.result)}</b>}</li>)}</ol>
      {live.over && ready.length > 0 && <ul className="ready">{ready.map((r) => <li key={r.label}><details><summary>{t(r.label)}</summary><p>{r.text}</p></details><a className="btn main small" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(r.text)}`}>{t("WhatsApp par bhejo")}</a></li>)}</ul>}
    </div>
  );
}

const PLANS = JOB_IDS.map((id) => JOBS[id](null));
/** The ones used most days. All of them are on the Aage page and in the list of jobs. */
const HOME: JobId[] = ["open_day", "restock", "festival_prep", "close_day"];
export function JobRow({ onRun, waiting, onCall }: { onRun: (id: JobId) => void; waiting: number; onCall: () => void }) {
  const { t } = useLang();
  return <ul className="job-row" aria-label={t("Ek baar boliye, poora kaam")}><li><Link href="/aage">{t("Aaj kya karein")}{waiting > 0 && ` (${waiting})`}</Link></li><li><button type="button" className="dial" onClick={onCall}>{t("Munshi phone kare")}</button></li>{PLANS.filter((j) => HOME.includes(j.id as JobId)).map((j) => <li key={j.id}><button type="button" onClick={() => onRun(j.id as JobId)}>{t(j.name)}</button></li>)}</ul>;
}

export function JobsPanel({ runs, onRun }: { runs: Run[]; onRun: (id: JobId) => void }) {
  const { t } = useLang();
  return (
    <div className="split">
      <div><h3>{t("Ek baar boliye, poora kaam")}</h3><ul className="lines">{PLANS.map((j) => <li key={j.id}><span><b>{t(j.name)}</b><small>{t(j.about)}</small></span><button type="button" className="btn quiet small" onClick={() => onRun(j.id as JobId)}>{t("Shuru karo")}</button></li>)}</ul></div>
      <div><h3>{t("Pichhle kaam")}</h3>{!runs.length && <p>{t("Abhi koi kaam nahi hua.")}</p>}
        {runs.slice(0, 8).map((r) => <details key={r.id} className="ran"><summary>{t(r.name)} <small>{new Date(r.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}, {t(r.state === "done" ? "Poora hua" : "Roka gaya")}</small></summary><ul className="lines">{r.lines.map((l, i) => <li key={i}><span>{t(l.name)}</span><small>{l.state === "done" ? t(l.result) : t(SAID[l.state])}</small></li>)}</ul></details>)}
        <p className="fine">{t("Kuch bhi likhne se pehle Munshi poochhti hai. Message aap khud bhejte hain.")}</p></div>
    </div>
  );
}

/** A thread of light from the voice to the part of the shop it is reading. Only on wide screens. */
export function Beam({ target }: { target: string | null }) {
  const [path, setPath] = useState<string | null>(null);
  useEffect(() => {
    const draw = () => {
      const from = document.querySelector(".halo")?.getBoundingClientRect();
      const to = target && innerWidth >= 900 ? document.querySelector(".side[data-hot], .tiles [data-hot]")?.getBoundingClientRect() : null;
      if (!from || !to) return setPath(null);
      const x = from.x + from.width / 2, y = from.y + from.height / 2;
      const below = to.top > from.bottom;
      const ex = below ? to.x + to.width / 2 : to.x > x ? to.x : to.right;
      const ey = below ? to.top : Math.min(to.bottom - 20, Math.max(to.top + 20, y));
      const far = Math.hypot(ex - x, ey - y), r = from.width * 0.36;
      const sx = x + ((ex - x) / far) * r, sy = y + ((ey - y) / far) * r;
      setPath(below ? `M${sx} ${sy} C${sx} ${(sy + ey) / 2 + 40}, ${ex} ${(sy + ey) / 2}, ${ex} ${ey}` : `M${sx} ${sy} C${(sx + ex) / 2} ${sy}, ${(sx + ex) / 2} ${ey}, ${ex} ${ey}`);
    };
    const first = requestAnimationFrame(draw);
    const again = setTimeout(draw, 700);
    addEventListener("resize", draw);
    return () => { cancelAnimationFrame(first); clearTimeout(again); removeEventListener("resize", draw); };
  }, [target]);
  return path ? <svg className="beam" aria-hidden key={target}><path d={path} pathLength={1} /><path className="spark" d={path} pathLength={1} /></svg> : null;
}
