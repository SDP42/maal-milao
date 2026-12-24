"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Spread } from "@/components/app/Frame";
import { turn } from "@/components/app/Leaf";
import { usePrefs } from "@/components/app/prefs";
import { Events } from "@/components/ahead/Events";
import { Goods } from "@/components/ahead/Goods";
import { Money } from "@/components/ahead/Money";
import { Papers, People } from "@/components/ahead/People";
import { waitText } from "@/components/munshi/useModel";
import { useHost } from "@/components/munshi/Host";
import { JOBS } from "@/lib/agent/jobs";
import { JOB_IDS } from "@/lib/agent/types";
import { useLang } from "@/lib/i18n/local";
import { advise, type Part } from "@/lib/shop/advice";

const PARTS: [Part, string][] = [["do", "Aaj kya karein"], ["events", "Tyohaar"], ["money", "Paisa"], ["goods", "Maal"], ["people", "Grahak"], ["papers", "Kaagaz"]];
const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** What is likely to happen in this shop, and what to do about it. */
export default function Aage() {
  const { m, shop: open, now, part, setPart } = useHost();
  const shop = now ? open : null;
  const { book, model } = open;
  const { big } = usePrefs();
  const { t, show } = useLang();
  const list = useMemo(() => (shop ? advise(shop) : []), [shop]);
  const top = list.slice(0, 1);
  const line = top[0]?.say ?? { hi: "अभी कोई ज़रूरी काम नहीं दिखता।", show: "Abhi koi zaroori kaam nahi dikhta." };

  return (
    <Spread tab="/aage" big={big}>
      <div className="ahead">
        <div className="board-top"><h1>{t("Aage kya hoga, kya karein")}</h1></div>
        <fieldset className="spans parts"><legend className="sr">{t("Kya dekhna hai?")}</legend>{PARTS.map(([id, name]) => <label key={id}><input type="radio" name="part" className="sr" checked={part === id} onChange={() => setPart(id)} />{t(name)}</label>)}</fieldset>
        {!model && <p className="note">{t(waitText(book))}</p>}
        {!shop ? null : part === "do" ? <>
          <div className="told"><p aria-live="polite">{show(line)}</p><button type="button" className="btn main" onClick={() => (m.tour ? m.endTour() : void m.hear("Forecast sunao", t("Forecast sunao")))}>{t(m.tour ? "Ruko" : "Forecast sunao")}</button></div>
          <ol className="advice" data-mark="advice">{list.map((a) => <li key={a.id} data-kind={a.kind} data-mark={`advice-${a.id}`}><div><small>{t(a.kind === "likely" ? "Andaaza" : "Bahi se")}</small><p>{show(a.say)}</p></div>{a.rupees !== null && a.rupees > 0 && <b>{rs(a.rupees)}</b>}
            {"job" in a.go ? <Link transitionTypes={turn("/aage", "/aaj")} className="btn main small" href={`/aaj?job=${a.go.job}`}>{t("Munshi kare")}</Link> : "talk" in a.go ? <Link className="btn main small" href="/aaj?baat">{t("Dekho")}</Link> : a.go.part === "do" ? <Link className="btn quiet small" href="/aaj">{t("Likho")}</Link> : <button type="button" className="btn quiet small" onClick={() => { if ("part" in a.go) setPart(a.go.part); scrollTo({ top: 0 }); }}>{t("Dekho")}</button>}</li>)}</ol>
          <h2 className="all-jobs">{t("Poora kaam Munshi se karwaiye")}</h2>
          <ul className="job-cards">{JOB_IDS.map((id) => JOBS[id](null)).map((j) => <li key={j.id}><Link transitionTypes={turn("/aage", "/aaj")} href={`/aaj?job=${j.id}`}><b>{t(j.name)}</b><span>{t(j.about)}</span></Link></li>)}</ul>
          <p className="fine">{t("Har salah aapki bahi aur bikri ke andaaze se bani hai. Karna ya na karna aapka faisla hai.")}{!book.own && <> {t("Yeh namoona dukaan hai.")}</>}</p>
        </> : part === "events" ? <Events shop={shop} /> : part === "money" ? <Money shop={shop} /> : part === "goods" ? <Goods shop={shop} /> : part === "people" ? <People shop={shop} /> : <Papers shop={shop} />}
      </div>
    </Spread>
  );
}
