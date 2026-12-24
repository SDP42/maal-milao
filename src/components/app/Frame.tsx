"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { PERSONAS, type Persona } from "@/lib/speech/lines";
import { setPrefs, usePrefs } from "./prefs";

const TABS = [["/aaj", "Aaj"], ["/dukaan", "Delivery"], ["/bahi", "Bahi"]] as const;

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

/** The owner's screens: the shop stays in view, and the work happens on the sheet beside it. */
export default function Frame({ tab, over, children }: { tab: (typeof TABS)[number][0]; over?: ReactNode; children: ReactNode }) {
  const { big } = usePrefs();
  return (
    <main className="app" data-big={big || undefined}>
      <header className="bar">
        <Link href="/" className="brand" lang="hi">माल मिलाओ</Link>
        <nav aria-label="Owner screens">{TABS.map(([href, name]) => <Link key={href} href={href} aria-current={tab === href ? "page" : undefined}>{name}</Link>)}</nav>
        <Settings />
      </header>
      <div className="view">{over}</div>
      <section className="sheet">{children}</section>
    </main>
  );
}

/** A screen for someone who is not the owner. */
export function Guest({ who, children }: { who: string; children: ReactNode }) {
  return (
    <main className="app guest">
      <header className="bar"><span className="brand" lang="hi">माल मिलाओ</span><span className="who">{who}</span></header>
      <div className="view" />
      <section className="sheet">{children}</section>
    </main>
  );
}
