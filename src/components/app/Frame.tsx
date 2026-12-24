"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { getBook, getServerBook, hasOwn, subscribe, switchShop, type Which } from "@/lib/shop/book";
import { PERSONAS, type Persona } from "@/lib/speech/lines";
import { isLang, LANGS } from "@/lib/i18n/langs";
import { useLang } from "@/lib/i18n/local";
import { InstallButton } from "./Install";
import { Keep } from "./Keep";
import { Leaf, Screen, turn } from "./Leaf";
import { PhoneEars, useEarsReady } from "./PhoneEars";
import { pick } from "./follow";
import { setPrefs, usePrefs } from "./prefs";
import { useWorld } from "@/components/world/store";
import { useBays } from "./useBays";
import type { Stack } from "@/components/scene/packs";

const NONE: Stack[] = [];
const TABS = [["/aaj", "Munshi"], ["/dukaan", "Delivery"], ["/bahi", "Bahi"], ["/aage", "Aage"], ["/dashboard", "Dashboard"]] as const;

/** The sample shop and the owner's own shop live side by side on this phone. */
function Shops() {
  const { t } = useLang();
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const mine = useSyncExternalStore(subscribe, hasOwn, () => false);
  // A full load, so nothing from one shop stays on screen in the other.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  const go = (to: Which) => { switchShop(to); location.assign("/aaj"); };
  return <fieldset className="shops"><legend>{t("Kaun si dukaan?")}</legend><p><b>{book.own?.name ?? t("Namoona dukaan")}</b></p>
    <div className="acts">{book.own ? <button type="button" className="btn quiet small" onClick={() => go("sample")}>{t("Namoona dukaan")}</button> : mine && <button type="button" className="btn quiet small" onClick={() => go("own")}>{t("Apni dukaan kholo")}</button>}<Link className="btn quiet small" href="/shuru">{t(mine ? "Saamaan jodo" : "Apni dukaan jodo")}</Link></div></fieldset>;
}

function Settings() {
  const { t } = useLang();
  const prefs = usePrefs();
  return (
    <details className="settings">
      <summary>{t("Awaaz")}</summary>
      <div className="settings-body">
        <fieldset><legend>{t("Kaise bolun?")}</legend>
          {(Object.keys(PERSONAS) as Persona[]).map((id) => <label key={id}><input type="radio" name="voice" checked={prefs.voice === id} onChange={() => setPrefs({ voice: id })} /><span><b>{t(PERSONAS[id].name)}</b>{t(PERSONAS[id].note)}</span></label>)}
        </fieldset>
        <Shops />
        <label className="switch"><input type="checkbox" checked={prefs.big} onChange={(e) => setPrefs({ big: e.target.checked })} /><span>{t("Bade akshar")}</span></label>
        <label className="switch"><input type="checkbox" checked={prefs.wake} onChange={(e) => setPrefs({ wake: e.target.checked })} /><span>{t("App khulte hi sunna shuru karo")}</span></label>
        <label className="switch"><input type="checkbox" checked={prefs.auto} onChange={(e) => setPrefs({ auto: e.target.checked })} /><span>{t("Bikri bolte hi likh do")}</span></label>
        <label className="switch"><input type="checkbox" checked={prefs.follow} onChange={(e) => setPrefs({ follow: e.target.checked })} /><span>{t("Jis bhasha mein boliye, usi mein jawab")}</span></label>
        <PhoneEars />
        <InstallButton />
        <Keep />
      </div>
    </details>
  );
}

function Language() {
  const { lang } = usePrefs();
  return <select className="lang" aria-label="Language" value={lang} onChange={(e) => isLang(e.target.value) && pick(e.target.value)}>{LANGS.map(([id, own, english]) => <option key={id} value={id}>{own === english ? own : `${own} · ${english}`}</option>)}</select>;
}

export function Bar({ tab }: { tab: (typeof TABS)[number][0] }) {
  useEarsReady();
  const { t } = useLang();
  return (
    <header className="bar">
      <Link href="/" className="brand" lang="hi">माल मिलाओ</Link>
      <nav aria-label="Owner screens">{TABS.map(([href, name]) => <Link key={href} href={href} transitionTypes={turn(tab, href)} aria-current={tab === href ? "page" : undefined}>{t(name)}</Link>)}</nav>
      <Language />
      <Settings />
    </header>
  );
}

/** The owner's screens: the shop stays in view, and the work happens on the sheet beside it. */
export default function Frame({ tab, over, children }: { tab: (typeof TABS)[number][0]; over?: ReactNode; children: ReactNode }) {
  const { big } = usePrefs();
  return (
    <Screen kind="leaf"><main className="app" data-big={big || undefined}>
      <Bar tab={tab} />
      <div className="view">{over}</div>
      <Leaf kind="leaf"><section className="sheet">{children}</section></Leaf>
    </main></Screen>
  );
}

/** A page as wide as the ledger lying open on the counter, with the shop still in view above it. */
export function Spread({ tab, big, children }: { tab: (typeof TABS)[number][0]; big?: boolean; children: ReactNode }) {
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const bays = useBays(book);
  // Once the shop has scrolled out of sight there is nothing to draw.
  const [seen, setSeen] = useState(true);
  useEffect(() => { const look = () => setSeen(scrollY < innerHeight * 0.4); addEventListener("scroll", look, { passive: true }); return () => removeEventListener("scroll", look); }, []);
  useWorld({ on: seen, shot: "shelves", free: "above", stacks: NONE, hasBill: false, bays, lit: null });
  return (
    <Screen kind="spread"><main className="app board" data-big={big || undefined}>
      <Bar tab={tab} />
      <Leaf kind="spread"><div className="board-in">{children}</div></Leaf>
    </main></Screen>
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
