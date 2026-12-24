"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Bar } from "@/components/app/Frame";
import { usePrefs } from "@/components/app/prefs";
import { Events } from "@/components/ahead/Events";
import { Goods } from "@/components/ahead/Goods";
import { Money } from "@/components/ahead/Money";
import { Papers, People } from "@/components/ahead/People";
import { useModel, waitText } from "@/components/munshi/useModel";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { JOBS } from "@/lib/agent/jobs";
import { JOB_IDS } from "@/lib/agent/types";
import type { Shop } from "@/lib/agent/tools";
import { useLang } from "@/lib/i18n/local";
import { J } from "@/lib/i18n/say";
import { advise, type Part } from "@/lib/shop/advice";
import { catalogue, getBook, getServerBook, subscribe } from "@/lib/shop/book";
import { withPrices } from "@/lib/shop/profit";

const PARTS: [Part, string][] = [["do", "Aaj kya karein"], ["events", "Tyohaar"], ["money", "Paisa"], ["goods", "Maal"], ["people", "Grahak"], ["papers", "Kaagaz"]];
const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** What is likely to happen in this shop, and what to do about it. */
export default function Aage() {
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const model = useModel(book);
  const [part, setPart] = useState<Part>("do");
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { const first = setTimeout(() => setNow(new Date()), 0); return () => clearTimeout(first); }, []);
  const { voice } = usePrefs();
  const { t, show } = useLang();
  const { speaking, say, quiet } = useSpeaker(voice === "silent");
  const shop: Shop | null = useMemo(() => (now ? { book, feedback: [], products: withPrices(book, catalogue(book)), model, now, waiting: 0 } : null), [book, model, now]);
  const list = useMemo(() => (shop ? advise(shop) : []), [shop]);
  const top = list.slice(0, 3);
  const line = top.length ? { hi: J(top.map((a) => a.say.hi), " "), show: top.map((a) => a.say.show).join(" ") } : { hi: "अभी कोई ज़रूरी काम नहीं दिखता।", show: "Abhi koi zaroori kaam nahi dikhta." };

  return (
    <main className="app board">
      <Bar tab="/aage" />
      <div className="board-in ahead">
        <div className="board-top"><h1>{t("Aage kya hoga, kya karein")}</h1></div>
        <fieldset className="spans parts"><legend className="sr">{t("Kya dekhna hai?")}</legend>{PARTS.map(([id, name]) => <label key={id}><input type="radio" name="part" className="sr" checked={part === id} onChange={() => setPart(id)} />{t(name)}</label>)}</fieldset>
        {!model && <p className="note">{t(waitText(book))}</p>}
        {!shop ? null : part === "do" ? <>
          <div className="told"><p aria-live="polite">{show(line)}</p><button type="button" className="btn main" onClick={() => (speaking ? quiet() : void say(line))}>{t(speaking ? "Ruko" : "Sunao")}</button></div>
          <ol className="advice">{list.map((a) => <li key={a.id} data-kind={a.kind}><div><small>{t(a.kind === "likely" ? "Andaaza" : "Bahi se")}</small><p>{show(a.say)}</p></div>{a.rupees !== null && a.rupees > 0 && <b>{rs(a.rupees)}</b>}
            {"job" in a.go ? <Link className="btn main small" href={`/aaj?job=${a.go.job}`}>{t("Munshi kare")}</Link> : "talk" in a.go ? <Link className="btn main small" href="/aaj?baat">{t("Dekho")}</Link> : a.go.part === "do" ? <Link className="btn quiet small" href="/aaj">{t("Likho")}</Link> : <button type="button" className="btn quiet small" onClick={() => { if ("part" in a.go) setPart(a.go.part); scrollTo({ top: 0 }); }}>{t("Dekho")}</button>}</li>)}</ol>
          <h2 className="all-jobs">{t("Poora kaam Munshi se karwaiye")}</h2>
          <ul className="job-cards">{JOB_IDS.map((id) => JOBS[id](null)).map((j) => <li key={j.id}><Link href={`/aaj?job=${j.id}`}><b>{t(j.name)}</b><span>{t(j.about)}</span></Link></li>)}</ul>
          <p className="fine">{t("Har salah aapki bahi aur bikri ke andaaze se bani hai. Karna ya na karna aapka faisla hai.")}{!book.own && <> {t("Yeh namoona dukaan hai.")}</>}</p>
        </> : part === "events" ? <Events shop={shop} /> : part === "money" ? <Money shop={shop} /> : part === "goods" ? <Goods shop={shop} /> : part === "people" ? <People shop={shop} /> : <Papers shop={shop} />}
      </div>
    </main>
  );
}
