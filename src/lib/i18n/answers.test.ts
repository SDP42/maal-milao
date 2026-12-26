import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ask } from "@/lib/agent/run";
import type { Shop } from "@/lib/agent/tools";
import { SAMPLE_BOOK } from "@/lib/shop/book";
import { PRODUCTS } from "@/lib/shop/sample";
import type { LangId } from "./langs";
import { inLanguage } from "./say";

const shop = { book: SAMPLE_BOOK, products: PRODUCTS, model: null, now: new Date("2026-12-26T06:00:00Z"), feedback: [], orders: [] } as unknown as Shop;
const ASKED = ["आज कितनी बिक्री हुई", "आज कितना मुनाफा हुआ", "श्री ट्रेडर्स को कितना देना है", "सर्फ कितना बचा है", "क्या मंगवाना है", "कौन सा माल एक्सपायर होने वाला है", "सुनीता पर कितना उधार है", "आज का हिसाब बताओ", "सर्फ किस रेट में आया था", "मैगी कब खत्म होगी", "आज क्या करना है", "गुप्ता ने कब कम माल दिया", "दुकान बंद करो", "do maggi becha", "maggi ka daam 15 karo", "सुनीता को उधार दूं"];
it.each(["gu-IN", "mr-IN"] as LangId[])("common answers exist in %s, so they are shown and spoken", async (lang) => {
  const dict = JSON.parse(readFileSync(`public/lang/${lang}.json`, "utf8"));
  const missing: string[] = [];
  for (const q of ASKED) { const r = await ask(q, [], shop, { think: async () => null }, lang); if (!r) missing.push(`${q}: no answer`); else if (r.say.hi && !inLanguage(r.say, lang, dict)) missing.push(`${q}: ${r.say.hi}`); }
  expect(missing).toEqual([]);
});
