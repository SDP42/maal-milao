"use client";

import { LANGS } from "@/lib/i18n/langs";
import { unfollow } from "./follow";
import { usePrefs } from "./prefs";

const nameOf = (id: string) => LANGS.find((l) => l[0] === id)![1];
/** Shown after the app has turned to the language it heard, with one tap back. Names need no translation. */
export function Turned() {
  const { lang, was } = usePrefs();
  if (!was || was === lang) return null;
  return <span className="turned"><b>{nameOf(lang)}</b><button type="button" className="link" onClick={unfollow} aria-label={`Back to ${nameOf(was)}`}>↩ {nameOf(was)}</button></span>;
}
