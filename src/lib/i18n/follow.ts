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
/** Words that give a language away when its letters do not: Marathi beside Hindi, or Gujarati typed in English letters. */
const TELLS: [LangId, Set<string>][] = ([
  ["mr-IN", "किती झाली झाला झाले आहे आहेत आजची आजचा आजचे काय नाही मला सांगा दाखवा पाहिजे कुठे कधी विक्री उद्या करा द्या कोणता कोणती होणार शिल्लक द्यायचे मागवायचे साखर उघडा लिहा नको दोन पाच दहा अकरा पंधरा सोळा सतरा अठरा एकोणीस वीस चोवीस पंचवीस चाळीस पन्नास kiti zali zala jhali jhala zale aahe ahe aahet aajchi ajchi kay nahi mala sanga dakhva pahije kuthe kadhi vikri udya"],
  ["ne-IN", "कति भयो छ छन् आजको मलाई देखाउ देखाऊ कहिले चाहिन्छ भन्नुहोस् बिक्री kati bhayo chha ajako malai dekhau kahile chahinchha"],
  ["gu-IN", "केटलु केटलुं केटलो केटली केटला वेचाण थयु थयुं थयो छे आजे मने बतावो आपो जोइए नथी क्यारे कोने शु शुं ketlu ketla ketli ketlo vechan thayu thayo thai thaya chhe aaje mane batavo batao joiye nathi kem kyare kone vadhare"],
  ["ta-IN", "evvalavu evlo vilpanai innaikku inniku indru inru enna irukku irukka venum sollu sollunga kaattu ethanai eppo yaarukku"],
  ["te-IN", "entha enta ammakalu ammakam eeroju ivala enni cheppu cheppandi undi kavali chupinchu emiti eppudu evariki"],
  ["bn-IN", "koto kotota hoyeche hoechhe ajke aajke dekhao bolo achhe lagbe kothay kobe amar bikri"],
  ["pa-IN", "ajj kinni kinna kinne vikri hoyi dasso vikhao chahida kadon mainu"],
  ["kn-IN", "eshtu marata aayitu ayitu ivattu indu yenu enu torisu beku heli yavaga"],
  ["ml-IN", "ethra vilpana innu nadannu undu venam kaanikku parayu eppol enthu"],
] as [LangId, string][]).map(([l, w]) => [l, new Set(w.split(" "))]);
/** Hindi that a service wrote in another alphabet: the sound was right and the letters were not. */
const PLAIN_HINDI = new Set("कितना कितनि कितने हुइ हुआ हुए चाहिए बताओ दिखाओ बिकरि".split(" "));
const BLOCKS = [0x980, 0xa00, 0xa80, 0xb00, 0xb80, 0xc00, 0xc80, 0xd00];
/** The Indian alphabets stand in the same order, so a letter of one can be read as Hindi's. */
const inHindi = (w: string) => [...w].map((c) => { const n = c.codePointAt(0)!; const b = BLOCKS.find((x) => n >= x && n < x + 0x80); return b ? String.fromCodePoint(n - b + 0x900) : c; }).join("").replace(/ी/g, "ि").replace(/ई/g, "इ").replace(/ू/g, "ु").replace(/़/g, "");
const wordsOf = (s: string) => s.toLowerCase().split(/[\s,.!?।؟|"“”']+/).filter(Boolean);
export const isHindi = (l: LangId) => l === "hinglish" || l === "hi-IN";

/**
 * The language a sentence is in, or null when nobody could tell: "Surf 18" is the same in every language.
 * `said` is what the speech service believed. The letters it wrote must agree with it.
 */
export function spokenIn(words: string, said?: unknown): LangId | null {
  const claim = isLang(said) ? said : null;
  const [n, langs] = LETTERS.map(([r, l]) => [words.match(r)?.length ?? 0, l] as const).reduce((a, b) => (b[0] > a[0] ? b : a));
  const all = wordsOf(words);
  const [tell, told] = TELLS.map(([l, set]) => [l, all.filter((w) => set.has(w)).length] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
  if (n) {
    if (langs[0] !== "hi-IN" && all.some((w) => PLAIN_HINDI.has(inHindi(w)))) return "hi-IN";
    if (langs.length === 1) return langs[0];
    if (langs[0] === "bn-IN" && /[ৰৱ]/.test(words)) return "as-IN";
    if (langs[0] === "hi-IN" && told >= 2 && (!claim || isHindi(claim))) return tell;
    // One word that Hindi never uses is enough when no Hindi word stands beside it: "दुकान बंद करा".
    if (langs[0] === "hi-IN" && told === 1 && all.length >= 2 && (!claim || isHindi(claim)) && !all.some((w) => HINDI.has(w))) return tell;
    if (claim && langs.includes(claim)) return claim;
    // Kannada is sometimes written down in Hindi letters. No Hindi word in it means the service was right about the language.
    if (langs[0] === "hi-IN" && claim && claim !== "en-IN" && !isHindi(claim) && !words.split(/[\s,.!?।]+/).some((w) => HINDI.has(w))) return claim;
    return langs[0];
  }
  if (told >= 2) return tell;
  if (HINGLISH.test(words)) return "hinglish";
  // Tamil written in English letters: only the service can know.
  if (claim && !isHindi(claim) && claim !== "en-IN") return claim;
  return (words.match(ENGLISH)?.length ?? 0) >= 2 ? "en-IN" : null;
}

export interface Ask {
  /** The language in use. */ now: LangId;
  /** The one the owner picked by hand, if any. Hindi then keeps to its letters. */ mine?: LangId;
  words: string; said?: unknown;
  /** The language of the sentence before this one. */ before: LangId | null;
  /** Names of goods, which belong to no language. */ goods: string[];
  /** Languages the owner sent away with "back". */ refused: ReadonlySet<LangId>;
}
/** The language to answer in from now on, or null to stay. */
export function turnTo({ now, mine, words, said, before, goods, refused }: Ask): LangId | null {
  const to = spokenIn(words, said);
  if (!to || to === now) return null;
  const names = new Set(goods.flatMap((g) => g.toLowerCase().split(/[\s-]+/)));
  const real = wordsOf(words).filter((w) => /[\p{L}\p{M}]{2}/u.test(w) && !names.has(w));
  // Tamil letters can only be Tamil, so "how much sale?" is enough at two words. Hindi and English letters need more.
  if (real.length < (/[\p{Script=Devanagari}\p{Script=Latin}]/u.test(words) ? 3 : 2)) return null;
  if (refused.has(to)) return null;
  // Hindi is answered in the letters it was asked in, unless the owner has chosen.
  if (isHindi(to)) return !mine || !isHindi(mine) ? (isHindi(now) && mine ? null : to) : mine === now ? null : mine;
  // Spoken Urdu and spoken Hindi cannot be told apart by ear.
  if (said && ((to === "ur-IN" && isHindi(now)) || (TWICE.has(to) && before !== to))) return null;
  return to;
}
