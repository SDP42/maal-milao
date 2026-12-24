"use client";

import { turnTo } from "@/lib/i18n/follow";
import type { LangId } from "@/lib/i18n/langs";
import { spokenIn } from "@/lib/i18n/follow";
import { catalogue, getBook } from "@/lib/shop/book";
import { prefsNow, setPrefs } from "./prefs";

let before: LangId | null = null;
const refused = new Set<LangId>();

/** The language this sentence should be answered in. Nothing changes until `follow`. */
export function heardIn(words: string, said?: LangId): LangId | null {
  const p = prefsNow();
  const to = p.follow ? turnTo({ now: p.lang, home: p.home ?? p.lang, words, said, before, goods: catalogue(getBook()).flatMap((x) => [x.name, ...x.aliases]), refused }) : null;
  before = spokenIn(words, said) ?? before;
  return to;
}
/** Turns the whole app to it, and remembers the way back. */
export function follow(to: LangId | null) {
  const p = prefsNow();
  if (to) setPrefs({ lang: to, home: p.home ?? p.lang, was: p.lang });
  else if (p.was) setPrefs({ was: undefined });
}
/** The owner says it was heard wrongly: go back, and do not try that language again today. */
export function unfollow() {
  const p = prefsNow();
  if (!p.was) return;
  refused.add(p.lang);
  setPrefs({ lang: p.was, was: undefined });
}
/** A language chosen by hand. */
export const pick = (lang: LangId) => { refused.delete(lang); before = null; setPrefs({ lang, home: lang, was: undefined }); };
