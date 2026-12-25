"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import OneSentence from "@/components/OneSentence";
import type { Stack } from "@/components/scene/packs";
import { useBays } from "@/components/app/useBays";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { useWorld, walk, type Free, type Shot } from "@/components/world/store";
import { checkDelivery } from "@/lib/engine/check";
import { pastRates, SAMPLE_BOOK } from "@/lib/shop/book";
import { shopCode, shopKey } from "@/lib/shop/feedback";
import { PRODUCTS, SAMPLE_BILL } from "@/lib/shop/sample";
import { makeSlip, packSlip } from "@/lib/shop/slip";
import { politeLine, resultLine } from "@/lib/speech/lines";

const ITEMS = SAMPLE_BILL.lines.map((l, i) => ({ ...PRODUCTS[i], billed: l.quantity ?? 0 }));
const PAPERS = [
  { file: "Maal-Milao-Project-Report.pdf", cover: "project.webp", pages: 23, name: "Project report", about: "The problem, the answer, every feature, the scores, the cost, and our sources." },
  { file: "Maal-Milao-Technical-Documentation.pdf", cover: "technical.webp", pages: 12, name: "Technical documentation", about: "The matching engine, our own hearing model, the assistant, the data and security." },
];
const COUNTED = [18, 40, 24];
const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const SEATS = [
  { id: "malik", hi: "मालिक", name: "Owner", shot: "scale", text: "Talks to Munshi with both hands busy: sales, credit, stock, orders and dues, one tap and then only voice.", go: "Open the shop", href: "/aaj" },
  { id: "helper", hi: "हेल्पर", name: "Helper", shot: "count", text: "Counts by voice on their own phone. Prices and bills never appear there.", go: "Count as a helper", href: "/gino/" },
  { id: "supplier", hi: "सप्लायर", name: "Supplier", shot: "tempo", text: "Opens a slip showing one difference, and answers with one tap.", go: "Open a slip", href: "/parchi/" },
  { id: "grahak", hi: "ग्राहक", name: "Customer", shot: "door", text: "Scans the code on the counter and says what was torn, stale or missing.", go: "Speak as a customer", href: "/bolo/" },
] as const;

/** Leaving this page opens the ledger. */
const OPEN = ["change"];

export default function Landing() {
  const [at, setAt] = useState(0);
  const [counts, setCounts] = useState(COUNTED);
  const [seat, setSeat] = useState<(typeof SEATS)[number]["id"]>("malik");
  const [codes, setCodes] = useState<{ count: string; slip: string; customer: string } | null>(null);
  const root = useRef<HTMLElement>(null);
  const { speaking, say, quiet } = useSpeaker();
  const bays = useBays(SAMPLE_BOOK);

  const result = useMemo(() => checkDelivery(ITEMS.map((p, i) => ({ spoken: p.name, quantity: counts[i], unit: "piece" })), SAMPLE_BILL, PRODUCTS, pastRates(SAMPLE_BOOK)), [counts]);
  const line = useMemo(() => resultLine(result, PRODUCTS, "busy"), [result]);
  const polite = useMemo(() => politeLine(result, PRODUCTS), [result]);
  const sampleSlip = useMemo(() => {
    const r = checkDelivery(ITEMS.map((p, i) => ({ spoken: p.name, quantity: COUNTED[i], unit: "piece" })), SAMPLE_BILL, PRODUCTS, pastRates(SAMPLE_BOOK));
    return packSlip(makeSlip(SAMPLE_BILL, r, politeLine(r, PRODUCTS)));
  }, []);

  const path = useMemo(() => (["lane", "tempo", "count", "bill", "scale", "shelves", SEATS.find((s) => s.id === seat)!.shot, "shelves", "night"] as Shot[]).map((shot, i) => ({ shot, free: (i >= 4 && i <= 6 ? "left" : "right") as Free })), [seat]);
  const stacks = useMemo<Stack[]>(() => ITEMS.map((p, i) => ({ id: p.id, label: p.name.replace(/\s\d+\w+$/, ""), color: p.color, shape: p.shape, counted: at < 2 ? 0 : counts[i], billed: p.billed })), [at, counts]);
  useWorld({ ...path[at], stacks, hasBill: at >= 3, bays, lit: null });

  // Scrolling is walking: the camera moves with the page, not after it.
  useEffect(() => { walk.path = path; return () => { walk.path = null; }; }, [path]);
  useEffect(() => {
    const parts = [...(root.current?.querySelectorAll("[data-part]") ?? [])];
    let frame = 0;
    const read = () => {
      frame = 0;
      const middle = innerHeight / 2, reach = innerHeight * 0.36;
      const tops = parts.map((p) => p.getBoundingClientRect().top - middle);
      const i = Math.max(0, tops.findLastIndex((t) => t <= 0));
      const next = tops[i + 1] ?? parts[i].getBoundingClientRect().bottom - middle;
      walk.at = i + 1 < parts.length && next < reach ? i + 0.5 - next / (2 * reach) : i > 0 && -tops[i] < reach ? i - 0.5 - tops[i] / (2 * reach) : i;
      walk.drift = Math.min(1, Math.max(0, -tops[i] / Math.max(1, next - tops[i])));
      setAt(i);
    };
    const ask = () => { frame ||= requestAnimationFrame(read); };
    read();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    const key = shopKey();
    void Promise.all([shopCode(key, "count"), shopCode(key, "slip"), shopCode(key)]).then(([count, slip, customer]) => setCodes({ count, slip, customer }));
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
  }, []);

  const linkOf = (id: string, href: string) => (id === "malik" || !codes ? "/aaj" : id === "helper" ? href + codes.count : id === "supplier" ? `${href}${codes.slip}#${sampleSlip}` : href + codes.customer);

  return (
    <main className="land" ref={root} data-at={at}>
      <header className="land-bar"><span className="brand" lang="hi">माल मिलाओ</span><Link transitionTypes={OPEN} className="btn light small" href="/dukaan">Check a delivery</Link></header>

      <section data-part className="scene hero">
        <div>
          <h1>Count it before you pay for it.</h1>
          <p>A kirana owner says what arrived and photographs the bill. Maal Milao speaks up when the two don’t match, before the money goes.</p>
          <div className="acts"><Link transitionTypes={OPEN} className="btn light" href="/dukaan">Check a delivery</Link><Link transitionTypes={OPEN} className="btn ghost" href="/kahani">Watch the story</Link><a className="btn ghost" href="#reports">Read the reports</a></div>
        </div>
      </section>

      <section data-part className="scene"><div><h2>The tempo comes when the shop is full.</h2><p>Eighty-four packets, three customers at the counter, and a driver waiting for a signature. So the bill gets signed unread.</p></div></section>
      <section data-part className="scene"><div><h2 lang="hi">“सर्फ 18, मैगी 40, पारले जी 24।”</h2><p>The owner counts aloud, in the words they already use. Every packet they say lands on the scale.</p></div></section>
      <section data-part className="scene"><div><h2>Then the bill goes on the other side.</h2><p>One photo is enough. Its numbers stay hidden until the count is finished, so the paper can’t talk anyone into a number.</p></div></section>

      <section data-part className="scene play"><div className="card">
        <h2>Try it. Change what arrived.</h2>
        <ul className="count-list">{ITEMS.map((p, i) => <li key={p.id} data-off={counts[i] !== p.billed || undefined}><span>{p.name}<small>bill says {p.billed}</small></span>
          <span className="step"><button type="button" aria-label={`One less ${p.name}`} onClick={() => setCounts((c) => c.map((n, k) => (k === i ? Math.max(0, n - 1) : n)))}>−</button><b>{counts[i]}</b><button type="button" aria-label={`One more ${p.name}`} onClick={() => setCounts((c) => c.map((n, k) => (k === i ? Math.min(60, n + 1) : n)))}>+</button></span></li>)}</ul>
        <dl className="sum"><div><dt>Bill</dt><dd>{rs(result.billTotal ?? 0)}</dd></div><div className="big"><dt>For what arrived</dt><dd key={result.payable}>{result.payable === null ? "?" : rs(result.payable)}</dd></div></dl>
        <p className="says" aria-live="polite">{line.show}</p>
        <div className="acts"><button type="button" className="btn main" onClick={() => (speaking ? quiet() : void say(line))}>{speaking ? "Stop" : "Hear it in Hindi"}</button>{polite && <button type="button" className="btn quiet" onClick={() => void say(polite)}>Hear what to tell the driver</button>}</div>
        <p className="fine">Sample bill. The sums run in ordinary code on this page, the same code the shop screen uses.</p>
      </div></section>

      <section data-part className="scene play"><div className="card"><OneSentence say={say} quiet={quiet} /></div></section>

      <section data-part className="scene seats"><div className="card">
        <h2>Four people touch one delivery. Each gets their own screen.</h2>
        <ul>{SEATS.map((s) => <li key={s.id} data-on={seat === s.id || undefined}><button type="button" aria-expanded={seat === s.id} onClick={() => setSeat(s.id)} onPointerEnter={() => setSeat(s.id)}><b lang="hi">{s.hi}</b><span>{s.name}</span></button>
          <div className="more"><div><p>{s.text}</p><Link transitionTypes={OPEN} className="btn main small" href={linkOf(s.id, s.href)}>{s.go}</Link></div></div></li>)}</ul>
      </div></section>

      <section data-part className="solid">
        <div className="solid-in">
          <h2>The AI listens and reads. It never does the sums.</h2>
          <div className="who-does">
            <div><h3>Hears</h3><p>Speech AI from Sarvam or Gemini turns Hindi and Hinglish into words. Say “Surf 18 nahi, 20” and the count changes.</p></div>
            <div><h3>Reads</h3><p>Gemini copies the lines off the bill photo. If a number is smudged it leaves a blank, and the total waits for you.</p></div>
            <div><h3>Works it out</h3><p>Plain code compares count, bill and last rate, down to the paisa. The same input always gives the same answer.</p></div>
            <div><h3>Remembers</h3><p>Ask Munshi “Shree Traders ko kitna dena hai?” She answers with the bill she used, or says there is no record.</p></div>
          </div>
          <details className="more-of">
            <summary>What else the shop can do</summary>
            <div className="who-does">
              <div><h3>Festivals and cricket</h3><p>A checked calendar of every main faith, state days and India matches lifts the forecast, and says what to order by which date.</p></div>
              <div><h3>Two weeks of cash</h3><p>Which day money may run short, which supplier to pay first, and the best use of ₹5,000 on today’s order.</p></div>
              <div><h3>What slips away</h3><p>Expiry claims, UPI that never arrived, goods that went missing, packets that shrank at the same price.</p></div>
              <div><h3>What to do now</h3><p>One ranked list with rupees beside each line. Press “Munshi kare” and she does the whole job, asking first.</p></div>
            </div>
            <div className="acts"><Link transitionTypes={OPEN} className="btn quiet small" href="/aaj">Talk to Munshi</Link><Link transitionTypes={OPEN} className="btn quiet small" href="/aage">See what is ahead</Link><Link transitionTypes={OPEN} className="btn quiet small" href="/dashboard">Open the dashboard</Link></div>
          </details>
          <p className="limit">It can mishear in a noisy lane. So a delivery is saved only after the owner says “haan”, every number can be corrected, and a sale it heard wrong goes away with “wapas lo”.</p>
          <div className="papers" id="reports">
            <div><h2>Read how it was made.</h2><p>Two documents, for anyone who wants more than the demo. Both say what has not been tested yet.</p></div>
            {PAPERS.map((p) => <a key={p.file} className="paper" href={`/reports/${p.file}`} target="_blank" rel="noopener">
              <Image src={`/reports/${p.cover}`} alt="" width={496} height={702} unoptimized />
              <span><b>{p.name}</b><span>{p.about}</span><em>Open the PDF, {p.pages} pages</em></span>
            </a>)}
          </div>
        </div>
      </section>

      <section data-part className="scene end"><div>
        <h2>Shutter down, book settled.</h2>
        <p>No sign-up. Try the sample shop, or say your shop’s name and what you sell. Your own book opens on your phone.</p>
        <div className="acts"><Link transitionTypes={OPEN} className="btn light" href="/dukaan">Check a delivery</Link><Link transitionTypes={OPEN} className="btn ghost" href="/shuru">Set up your own shop</Link></div>
        <small>Built for Hack4Hack Code Clash 2026. The shop, suppliers, prices and complaints shown are samples.</small>
      </div></section>
    </main>
  );
}
