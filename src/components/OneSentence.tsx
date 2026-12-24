"use client";

import { useEffect, useRef, useState } from "react";
import type { useSpeaker } from "@/components/voice/useSpeaker";
import { JOBS, runJob, type Out } from "@/lib/agent/jobs";
import { SAMPLE_BOOK } from "@/lib/shop/book";
import { PRODUCTS } from "@/lib/shop/sample";

const EN = ["Check the shelf", "Estimate next week’s sales", "Find the supplier and last rate", "Write the messages"];
/** The forecast is trained here, on the visitor's own device, the first time it is needed. */
const learn = async () => { const [{ train }, { dateAt, sampleSales }] = await Promise.all([import("@/lib/ml/forecast"), import("@/lib/ml/sampleSales")]); return train(sampleSales(), dateAt); };
type Row = { state: string; result?: string };

/** The real "order taiyar karo" job, run on the sample shop by the same code as the shop screen. */
export default function OneSentence({ say, quiet }: Pick<ReturnType<typeof useSpeaker>, "say" | "quiet">) {
  const [rows, setRows] = useState<Row[]>(EN.map(() => ({ state: "wait" })));
  const [line, setLine] = useState("");
  const [ready, setReady] = useState<NonNullable<Out["ready"]>>([]);
  const [on, setOn] = useState(false);
  const run = useRef({ stopped: true });
  useEffect(() => () => { run.current.stopped = true; }, []);

  const stop = () => { run.current.stopped = true; quiet(); setOn(false); setRows((all) => all.map((r) => (r.state === "now" ? { state: "wait" } : r))); };
  const start = async () => {
    const mine = { stopped: false };
    run.current = mine;
    setOn(true); setReady([]); setRows(EN.map(() => ({ state: "wait" })));
    const model = await learn().catch(() => null);
    await runJob(JOBS.restock(null), {
      shop: () => ({ book: SAMPLE_BOOK, feedback: [], products: PRODUCTS, model, now: new Date(), waiting: 0 }),
      mark: (i, state, out) => { if (mine.stopped) return; setRows((all) => all.map((r, k) => (k === i ? { state, result: out?.result ?? r.result } : r))); if (out?.ready) setReady(out.ready); },
      speak: async (l) => { if (mine.stopped) return; setLine(l.show); await Promise.all([say(l), new Promise((r) => setTimeout(r, 900))]); },
      confirm: async () => false, write: () => false, stopped: () => mine.stopped,
    });
    if (!mine.stopped) setOn(false);
  };
  return <>
    <h2>One sentence starts the whole job.</h2>
    <p><span lang="hi">“ऑर्डर तैयार करो।”</span> Munshi does each step, says it aloud and ticks it off. Say <span lang="hi">“रुको”</span> and she stops.</p>
    <ol className="job-demo">{EN.map((name, i) => <li key={name} data-state={rows[i].state}><i aria-hidden="true" /><span>{name}</span>{rows[i].result && <b>{rows[i].result}</b>}</li>)}</ol>
    <p className="says" aria-live="polite">{line || "Order taiyar karo"}</p>
    {ready[0] && <pre className="slip-text">{ready[0].text}</pre>}
    <div className="acts"><button type="button" className="btn main" onClick={() => (on ? stop() : void start())}>{on ? "Stop" : ready.length ? "Run it again" : "Say “Order taiyar karo”"}</button></div>
    <p className="fine">Runs on the sample shop. The owner reads each message and sends it; the app never sends one itself.</p>
  </>;
}
