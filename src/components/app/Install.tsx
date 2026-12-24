"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLang } from "@/lib/i18n/local";

interface Offer extends Event { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: string }> }
let offer: Offer | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Keeps the browser's install offer for our own button, and keeps the app opening without internet. */
export default function Install() {
  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); offer = e as Offer; tell(); };
    const done = () => { offer = null; tell(); };
    addEventListener("beforeinstallprompt", keep);
    addEventListener("appinstalled", done);
    // Only in the built app: while coding, a kept copy would hide changes.
    if (process.env.NODE_ENV === "production") void navigator.serviceWorker?.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
    return () => { removeEventListener("beforeinstallprompt", keep); removeEventListener("appinstalled", done); };
  }, []);
  return null;
}

type State = "installed" | "ready" | "apple" | "menu";
function state(): State {
  if (matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone) return "installed";
  if (offer) return "ready";
  // An iPad says it is a Mac, but a Mac has no touch screen.
  return /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "apple" : "menu";
}

export function InstallButton() {
  const { t } = useLang();
  const now = useSyncExternalStore(subscribe, state, () => "installed" as State);
  if (now === "installed") return null;
  if (now === "ready") return <div className="installer"><button type="button" className="btn main" onClick={() => { const o = offer; offer = null; void o?.prompt(); tell(); }}>{t("App install karo")}</button></div>;
  return <div className="installer"><b>{t("App install karo")}</b><p>{t(now === "apple" ? "Safari mein Share dabaiye, phir Add to Home Screen." : "Chrome ya Edge ke menu mein Install chuniye. Mac ke Safari mein File, phir Add to Dock.")}</p></div>;
}
