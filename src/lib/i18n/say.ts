import type { Line } from "@/lib/speech/lines";
import type { LangId } from "./langs";

/**
 * Hindi sentences are built from fixed patterns. Each pattern is translated once, ahead of time,
 * and the names and amounts are put back untouched. Nothing about money is translated on the fly.
 */
type Made = { tpl: string; args: string[] } | { date: string } | { list: string[]; by: string } | { name: string };
const made = new Map<string, Made>();
const keep = (text: string, how: Made) => { if (made.size > 800) made.delete(made.keys().next().value!); made.set(text, how); return text; };

export function T(parts: TemplateStringsArray, ...values: (string | number | null | undefined)[]): string {
  const args = values.map((v) => String(v ?? ""));
  const text = parts.reduce((all, p, i) => all + args[i - 1] + p);
  // A sentence equal to one of its own parts must keep that part's record, or it would point at itself.
  return args.includes(text) ? text : keep(text, { tpl: parts.reduce((all, p, i) => `${all}{${i - 1}}${p}`), args });
}
export const D = (iso: string) => keep(new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("hi-IN", { day: "numeric", month: "long" }), { date: iso });
export const J = (list: string[], by = ", ") => { const text = list.join(by); return list.includes(text) ? text : keep(text, { list, by }); };
/** A product's Hindi name, remembered with the name used in other scripts. */
export const N = (hi: string, latin: string) => keep(hi, { name: latin.replace(/\s+\d+\s?(kg|g|l|ml)$/i, "") });

export type Dict = Record<string, string>;
const HI = /[\u0900-\u097F]/;

/** Returns null if any part has no checked translation, so the caller can show Hindi instead of a mix. */
export function localise(hi: string, lang: LangId, dict: Dict): string | null {
  const how = made.get(hi);
  if (how && "name" in how) return how.name;
  if (how && "date" in how) return new Date(how.date.length === 10 ? `${how.date}T00:00:00` : how.date).toLocaleDateString(`${lang === "od-IN" ? "or-IN" : lang}-u-nu-latn`, { day: "numeric", month: "long" });
  if (how && "list" in how) { const all = how.list.map((x) => localise(x, lang, dict)); return all.some((x) => x === null) ? null : all.join(how.by); }
  if (how && "tpl" in how) {
    const args = how.args.map((a) => (a ? localise(a, lang, dict) : ""));
    const tpl = /[\p{L}]/u.test(how.tpl.replace(/\{\d\}/g, "")) ? dict[how.tpl.trim()] : how.tpl;
    if (!tpl || args.some((a) => a === null)) return null;
    return (how.tpl.startsWith(" ") ? " " : "") + tpl.replace(/\{(\d)\}/g, (_, i) => args[Number(i)] ?? "");
  }
  if (dict[hi.trim()]) return (hi.startsWith(" ") ? " " : "") + dict[hi.trim()];
  return HI.test(hi) ? null : hi;
}

/** The sentence for a chosen language: `own` is null when only Hindi is available. */
export function inLanguage(line: Line, lang: LangId, dict: Dict): string | null {
  if (lang === "hinglish") return line.show;
  if (lang === "hi-IN") return line.hi;
  return line.own?.[lang] ?? localise(line.hi, lang, dict);
}
