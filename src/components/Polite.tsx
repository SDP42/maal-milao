"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LANGS, RTL, type LangId } from "@/lib/i18n/langs";
import { dictFor, useLang } from "@/lib/i18n/local";
import { inLanguage } from "@/lib/i18n/say";
import { setTongue } from "@/lib/shop/tongue";
import type { Line } from "@/lib/speech/lines";

/** What to say to the supplier's man, in his language if the owner chose one. The owner's own words stay beside it. */
export default function Polite({ line, supplier, tongue, slip, silent, onSay }: { line: Line; supplier: string; tongue: LangId | null; slip: string | null; silent: boolean; onSay: () => void }) {
  const { t, show, lang } = useLang();
  const [ready, setReady] = useState<{ of: string; text: string | null } | null>(null);
  const of = `${tongue} ${line.hi}`;
  useEffect(() => {
    if (!tongue) return;
    let live = true;
    void dictFor(tongue).then((dict) => { if (live) setReady({ of: `${tongue} ${line.hi}`, text: inLanguage(line, tongue, dict) }); });
    return () => { live = false; };
  }, [tongue, line]);
  const theirs = tongue && tongue !== lang && ready?.of === of ? ready.text : null;
  return (
    <blockquote className="polite">
      <p lang={theirs ? tongue! : undefined} dir={theirs && RTL.has(tongue!) ? "rtl" : undefined}>“{theirs ?? show(line)}”</p>
      {theirs && <small>{show(line)}</small>}
      {tongue && tongue !== lang && ready?.of === of && !ready.text && <small>{t("Yeh baat is bhasha mein abhi nahi hai.")}</small>}
      <label className="tongue">{t("Supplier ki bhasha")}<select value={tongue ?? ""} onChange={(e) => setTongue(supplier, (e.target.value || null) as LangId | null)}><option value="">{t("Meri bhasha")}</option>{LANGS.slice(1).map(([id, own, english]) => <option key={id} value={id}>{own === english ? own : `${own} (${english})`}</option>)}</select></label>
      <div className="acts"><button type="button" className="btn quiet" onClick={onSay} disabled={silent}>{t("Bolkar sunao")}</button>{slip && <><Link className="btn quiet" href={slip} target="_blank">{t("Parchi dekho")}</Link><button type="button" className="btn quiet" onClick={() => open(`https://wa.me/?text=${encodeURIComponent(`${theirs ?? line.show}\n${location.origin}${slip}`)}`, "_blank", "noopener")}>{t("WhatsApp par bhejo")}</button></>}</div>
    </blockquote>
  );
}
