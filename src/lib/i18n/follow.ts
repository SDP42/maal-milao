import { isLang, type LangId } from "./langs";

/** Which languages are written in which letters. The first is the usual one. */
const LETTERS: [RegExp, LangId[]][] = [
  [/\p{Script=Tamil}/gu, ["ta-IN"]], [/\p{Script=Telugu}/gu, ["te-IN"]], [/\p{Script=Kannada}/gu, ["kn-IN"]], [/\p{Script=Malayalam}/gu, ["ml-IN"]],
  [/\p{Script=Gujarati}/gu, ["gu-IN"]], [/\p{Script=Gurmukhi}/gu, ["pa-IN"]], [/\p{Script=Oriya}/gu, ["od-IN"]], [/\p{Script=Bengali}/gu, ["bn-IN", "as-IN"]],
  [/\p{Script=Ol_Chiki}/gu, ["sat-IN"]], [/\p{Script=Meetei_Mayek}/gu, ["mni-IN"]], [/\p{Script=Arabic}/gu, ["ur-IN", "sd-IN", "ks-IN"]],
  [/\p{Script=Devanagari}/gu, ["hi-IN", "mr-IN", "ne-IN", "mai-IN", "kok-IN", "doi-IN", "sa-IN", "brx-IN"]],
];
/** Often mistaken for a larger neighbour, so one sentence is not enough to change to them. */
const TWICE = new Set<LangId>(["as-IN", "ne-IN", "mai-IN", "kok-IN", "doi-IN", "sa-IN", "brx-IN", "sd-IN", "ks-IN", "mni-IN", "sat-IN"]);
const ENGLISH = /\b(what|which|when|how|much|many|is|are|was|the|today|tomorrow|show|tell|do|did|does|have|has|should|will|my|me|of|we|i|you|please|to)\b/gi;
const HINGLISH = /\b(hai|hain|ka|ki|ke|ko|kitna|kitni|kitne|kya|aaj|kal|karo|kar|mein|se|dikhao|batao|sunao|kholo|likho|diya|becha|liya|udhaar|chahiye|kaun|kab|kahan|nahi|haan|bhaiya)\b/i;
const HINDI = new Set("है हैं था थी थे का की के को में से पर ने कितना कितनी कितने क्या आज कल करो दो दिखाओ बताओ सुनाओ लिखो दिया लिया गया हुई हुआ चाहिए कौन कब कहां नहीं और".split(" "));
export const isHindi = (l: LangId) => l === "hinglish" || l === "hi-IN";

/**
 * The language a sentence is in, or null when nobody could tell: "Surf 18" is the same in every language.
 * `said` is what the speech service believed. The letters it wrote must agree with it.
 */
export function spokenIn(words: string, said?: unknown): LangId | null {
  const claim = isLang(said) ? said : null;
  const [n, langs] = LETTERS.map(([r, l]) => [words.match(r)?.length ?? 0, l] as const).reduce((a, b) => (b[0] > a[0] ? b : a));
  if (n) {
    if (langs.length === 1) return langs[0];
    if (claim && langs.includes(claim)) return claim;
    // Kannada is sometimes written down in Hindi letters. No Hindi word in it means the service was right about the language.
    if (langs[0] === "hi-IN" && claim && claim !== "en-IN" && !isHindi(claim) && !words.split(/[\s,.!?।]+/).some((w) => HINDI.has(w))) return claim;
    return langs[0];
  }
  if (HINGLISH.test(words)) return "hinglish";
  // Tamil written in English letters: only the service can know.
  if (claim && !isHindi(claim) && claim !== "en-IN") return claim;
  return (words.match(ENGLISH)?.length ?? 0) >= 2 ? "en-IN" : null;
}

export interface Ask {
  /** The language in use. */ now: LangId;
  /** The one the owner picked by hand, to go back to for Hindi. */ home: LangId;
  words: string; said?: unknown;
  /** The language of the sentence before this one. */ before: LangId | null;
  /** Names of goods, which belong to no language. */ goods: string[];
  /** Languages the owner sent away with "back". */ refused: ReadonlySet<LangId>;
}
/** The language to answer in from now on, or null to stay. */
export function turnTo({ now, home, words, said, before, goods, refused }: Ask): LangId | null {
  const to = spokenIn(words, said);
  if (!to || to === now) return null;
  const names = new Set(goods.flatMap((g) => g.toLowerCase().split(/[\s-]+/)));
  const real = words.toLowerCase().split(/[\s,.!?।|"“”]+/).filter((w) => /[\p{L}\p{M}]{2}/u.test(w) && !names.has(w));
  if (real.length < 3) return null;
  if (isHindi(to)) return isHindi(now) ? null : isHindi(home) ? home : "hi-IN";
  if (refused.has(to)) return null;
  // Spoken Urdu and spoken Hindi cannot be told apart by ear.
  if ((to === "ur-IN" && isHindi(now)) || (TWICE.has(to) && before !== to)) return null;
  return to;
}
