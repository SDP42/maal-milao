"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { PERSONAS, type Persona } from "@/lib/speech/lines";
import { isLang, LANGS } from "@/lib/i18n/langs";
import { useLang } from "@/lib/i18n/local";
import { setPrefs, usePrefs } from "./prefs";

const TABS = [["/aaj", "Munshi"], ["/dukaan", "Delivery"], ["/bahi", "Bahi"]] as const;

function Settings() {
  const prefs = usePrefs();
  return (
    <details className="settings">
      <summary>Awaaz</summary>
      <div className="settings-body">
        <fieldset><legend>Kaise bolun?</legend>
          {(Object.keys(PERSONAS) as Persona[]).map((id) => <label key={id}><input type="radio" name="voice" checked={prefs.voice === id} onChange={() => setPrefs({ voice: id })} /><span><b>{PERSONAS[id].name}</b>{PERSONAS[id].note}</span></label>)}
        </fieldset>
        <label className="switch"><input type="checkbox" checked={prefs.big} onChange={(e) => setPrefs({ big: e.target.checked })} /><span>Bade akshar</span></label>
      </div>
    </details>
  );
}

function Language() {
  const { lang } = usePrefs();
  return <select className="lang" aria-label="Language" value={lang} onChange={(e) => isLang(e.target.value) && setPrefs({ lang: e.target.value })}>{LANGS.map(([id, own, english]) => <option key={id} value={id}>{own === english ? own : `${own} · ${english}`}</option>)}</select>;
}

export function Bar({ tab }: { tab: (typeof TABS)[number][0] }) {
  const { t } = useLang();
  return (
    <header className="bar">
      <Link href="/" className="brand" lang="hi">माल मिलाओ</Link>
      <nav aria-label="Owner screens">{TABS.map(([href, name]) => <Link key={href} href={href} aria-current={tab === href ? "page" : undefined}>{t(name)}</Link>)}</nav>
      <Language />
      <Settings />
    </header>
  );
}

/** The owner's screens: the shop stays in view, and the work happens on the sheet beside it. */
export default function Frame({ tab, over, children }: { tab: (typeof TABS)[number][0]; over?: ReactNode; children: ReactNode }) {
  const { big } = usePrefs();
  return (
    <main className="app" data-big={big || undefined}>
      <Bar tab={tab} />
      <div className="view">{over}</div>
      <section className="sheet">{children}</section>
    </main>
  );
}

/** A screen for someone who is not the owner. */
export function Guest({ who, children }: { who: string; children: ReactNode }) {
  const { t } = useLang();
  return (
    <main className="app guest">
      <header className="bar"><span className="brand" lang="hi">माल मिलाओ</span><Language /><span className="who">{t(who)}</span></header>
      <div className="view" />
      <section className="sheet">{children}</section>
    </main>
  );
}
