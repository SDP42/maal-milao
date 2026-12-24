"use client";

import { useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/app/prefs";
import type { Line } from "@/lib/speech/lines";
import type { LangId } from "./langs";
import { inLanguage, type Dict } from "./say";

const loaded = new Map<LangId, Dict>();
const EMPTY: Dict = {};
/** Each language is its own small file, fetched only when chosen. */
export async function dictFor(lang: LangId): Promise<Dict> {
  if (lang === "hinglish") return EMPTY;
  const old = loaded.get(lang);
  if (old) return old;
  try {
    const reply = await fetch(`/lang/${lang}.json`);
    if (!reply.ok) return EMPTY;
    const dict = (await reply.json()) as Dict;
    loaded.set(lang, dict);
    return dict;
  } catch { return EMPTY; }
}

export function useLang() {
  const { lang } = usePrefs();
  const [ready, setReady] = useState<{ lang: LangId; dict: Dict } | null>(null);
  useEffect(() => { let live = true; void dictFor(lang).then((dict) => { if (live) setReady({ lang, dict }); }); return () => { live = false; }; }, [lang]);
  const dict = ready?.lang === lang ? ready.dict : EMPTY;
  /** Words on buttons and headings. An untranslated one stays in Hinglish. */
  const t = useCallback((text: string) => dict[text] ?? text, [dict]);
  const show = useCallback((line: Line | null | undefined) => (line ? inLanguage(line, lang, dict) ?? line.show : ""), [lang, dict]);
  return { lang, t, show };
}
