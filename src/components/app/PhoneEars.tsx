"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLang } from "@/lib/i18n/local";
import { closeEars, earsOffered, earState, knows, onEarState, openEars } from "@/lib/speech/device";
import { setPrefs, usePrefs } from "./prefs";

const SAYS = { off: "Ek baar 25 MB aayega. Phir Hindi mein bina internet ke sunega.", loading: "Aa raha hai…", ready: "Tayyar. Ab internet ke bina bhi sunega.", failed: "Nahi aaya. Internet dekhkar phir se chalu kijiye." } as const;

/** Turns on our own trained model, which hears on this device. It knows only Hindi, so other languages do not see it. */
export function PhoneEars() {
  const { t, lang } = useLang();
  const { here } = usePrefs();
  const state = useSyncExternalStore(onEarState, earState, () => "off" as const);
  const flip = (on: boolean) => { setPrefs({ here: on }); if (on) void openEars(); else closeEars(); };
  if (!knows(lang)) return null;
  return <label className="switch"><input type="checkbox" checked={here} onChange={(e) => flip(e.target.checked)} /><span><b>{t("Phone par hi suno")}</b><span role="status">{t(SAYS[state])}</span></span></label>;
}

/** Shown beside Munshi when the online AI cannot be reached: one tap, and this device hears for itself. */
export function EarsOffer() {
  const { t, lang } = useLang();
  const { here } = usePrefs();
  const offered = useSyncExternalStore(onEarState, earsOffered, () => false);
  const state = useSyncExternalStore(onEarState, earState, () => "off" as const);
  if (!offered || !knows(lang)) return null;
  if (!here) return <button type="button" className="btn light small" onClick={() => setPrefs({ here: true })}>{t("Phone par hi suno")}</button>;
  return state === "loading" || state === "failed" ? <small role="status">{t(SAYS[state])}</small> : null;
}

/** Gets the model ready again on every visit, once the owner has chosen it. */
export function useEarsReady() {
  const { here, lang } = usePrefs();
  useEffect(() => { if (here && knows(lang)) void openEars(); }, [here, lang]);
}
