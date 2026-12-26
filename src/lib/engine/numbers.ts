/** Hindi and Hinglish number words, 0 to 99, in Latin and Devanagari. */
const WORDS: [number, string][] = [
  [0, "zero shunya शून्य"], [1, "ek one एक"], [2, "do two दो"], [3, "teen three तीन"], [4, "char chaar four चार"],
  [5, "paanch panch five पांच पाँच"], [6, "chhe che chhah six छह छः छे"], [7, "saat seven सात"], [8, "aath eight आठ"],
  [9, "nau nine नौ"], [10, "das dus ten दस"], [11, "gyarah gyara eleven ग्यारह"], [12, "barah bara twelve बारह"],
  [13, "terah tera thirteen तेरह"], [14, "chaudah chauda fourteen चौदह"], [15, "pandrah pandra pandhrah pandhra pandarah fifteen पंद्रह पन्द्रह"],
  [16, "solah sola sixteen सोलह"], [17, "satrah satra seventeen सत्रह"], [18, "atharah athara eighteen अठारह"],
  [19, "unnis nineteen उन्नीस"], [20, "bees bis twenty बीस"], [21, "ikkis इक्कीस"], [22, "bais बाईस"], [23, "teis तेईस"],
  [24, "chaubis चौबीस"], [25, "pachis pachchis पच्चीस"], [26, "chhabbis chabbis छब्बीस"], [27, "sattais सत्ताईस"],
  [28, "atthais अट्ठाईस"], [29, "untis उनतीस"], [30, "tees thirty तीस"], [31, "ikattis इकतीस"], [32, "battis बत्तीस"],
  [33, "taintis तैंतीस"], [34, "chauntis चौंतीस"], [35, "paintis पैंतीस"], [36, "chhattis chattis छत्तीस"], [37, "saintis सैंतीस"],
  [38, "adtis अड़तीस"], [39, "untalis उनतालीस"], [40, "chalis chaalis forty चालीस"], [41, "iktalis इकतालीस"],
  [42, "bayalis बयालीस"], [43, "taintalis तैंतालीस"], [44, "chawalis चवालीस"], [45, "paintalis पैंतालीस"],
  [46, "chhiyalis छियालीस"], [47, "saintalis सैंतालीस"], [48, "adtalis अड़तालीस"], [49, "unchas उनचास"],
  [50, "pachas fifty पचास"], [51, "ikyavan ikyawan इक्यावन"], [52, "bavan bawan बावन"], [53, "tirpan तिरपन"], [54, "chauvan chawan चौवन"], [55, "pachpan पचपन"], [56, "chhappan chappan छप्पन"], [57, "sattavan sattawan सत्तावन"],
  [58, "atthavan athawan अट्ठावन अठावन"], [59, "unsath उनसठ"], [60, "saath sixty साठ"], [61, "iksath इकसठ"], [62, "basath बासठ"], [63, "tirsath तिरसठ"], [64, "chausath चौंसठ चौसठ"], [65, "painsath पैंसठ"], [66, "chhiyasath छियासठ"],
  [67, "sadsath सड़सठ"], [68, "adsath अड़सठ"], [69, "unhattar उनहत्तर"], [70, "sattar seventy सत्तर"], [71, "ikhattar इकहत्तर"], [72, "bahattar बहत्तर"], [73, "tihattar तिहत्तर"], [74, "chauhattar चौहत्तर"], [75, "pachattar पचहत्तर"],
  [76, "chhihattar छिहत्तर"], [77, "satattar सतहत्तर"], [78, "athhattar अठहत्तर"], [79, "unasi उनासी"], [80, "assi eighty अस्सी"], [81, "ikyasi इक्यासी"], [82, "bayasi बयासी"], [83, "tirasi तिरासी"], [84, "chaurasi चौरासी"],
  [85, "pachasi पचासी"], [86, "chhiyasi छियासी"], [87, "sattasi सत्तासी"], [88, "atthasi अट्ठासी अठासी"], [89, "navasi नवासी"], [90, "nabbe ninety नब्बे"], [91, "ikyanve इक्यानवे"], [92, "banve बानवे"], [93, "tiranve तिरानवे"],
  [94, "chauranve चौरानवे"], [95, "pachanve पचानवे पंचानवे"], [96, "chhiyanve छियानवे"], [97, "sattanve सत्तानवे"], [98, "atthanve अट्ठानवे अठानवे"], [99, "ninyanve निन्यानवे"],
];

const SMALL = new Map<string, number>();
for (const [value, names] of WORDS) for (const name of names.split(" ")) SMALL.set(name, value);

/** One spelling for the many ways a Hindi number is typed: "pachaas" and "pachas", "unnees" and "unnis". */
const plain = (word: string) => word.replace(/w/g, "v").replace(/chh/g, "ch").replace(/(ch)+/g, "ch").replace(/a+/g, "a").replace(/ee+|i+/g, "i").replace(/oo+|u+/g, "u").replace(/([a-z])\1+/g, "$1").replace(/ah$/, "a");
/** Only from eleven up. The short words below that are too close to names and everyday talk. */
const TYPED = new Map<string, number>();
for (const [value, names] of WORDS) if (value > 10) TYPED.set(plain(names.split(" ")[0]), value);
/** A number up to 99, however it is spelled. "Sath" is left out, because "ke sath" means with. */
const small = (word: string | undefined): number | undefined => (word === undefined ? undefined : SMALL.get(word) ?? (/^[a-z]{4,}$/.test(word) && word !== "sath" ? TYPED.get(plain(word)) : undefined));

/** "Twenty five" is one number in English. In Hindi "bees paanch" is two. */
const ONES = new Set(["one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]);
const HUNDRED = new Set(["sau", "hundred", "सौ"]);
const THOUSAND = new Set(["hazaar", "hazar", "hajaar", "hajar", "thousand", "हजार", "हज़ार"]);
const FIXED = new Map<string, number>([
  ["dedh", 1.5], ["डेढ़", 1.5], ["dhai", 2.5], ["ढाई", 2.5], ["darjan", 12], ["dozen", 12], ["दर्जन", 12],
]);
/** Said before a number: "saade teen" is 3.5, "sava do" is 2.25, "paune do" is 1.75. */
const LEAN = new Map<string, number>([["saade", 0.5], ["sadhe", 0.5], ["saadhe", 0.5], ["साढ़े", 0.5], ["sava", 0.25], ["sawa", 0.25], ["सवा", 0.25], ["paune", -0.25], ["pone", -0.25], ["पौने", -0.25]]);
const POINT = new Set(["point", "dashamlav", "पॉइंट", "प्वाइंट", "दशमलव"]);

export function toLatinDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966)).replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/[૦-૯]/g, (d) => String(d.charCodeAt(0) - 0x0ae6)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export interface NumberAt {
  value: number;
  /** How many words were used. */
  used: number;
}

/** Reads one number starting at a word. Returns null when there is none. */
export function readNumber(words: string[], start: number): NumberAt | null {
  let i = start;
  let total = 0;
  let current: number | null = null;
  let lean = 0;

  while (i < words.length) {
    const word = words[i];
    if (/^\d+(\.\d+)?$/.test(word)) {
      const n = Number(word);
      // "3 hazaar 500" and "5 sau 50" are one number; "Surf 18 40" is not.
      if (current === null && (!total || (n < 1000 && THOUSAND.has(words[i - 1])))) current = n + lean;
      else if (current !== null && n < 100 && HUNDRED.has(words[i - 1])) current += n;
      else break;
    } else if (LEAN.has(word) && current === null && !lean) {
      lean = LEAN.get(word)!;
    } else if (POINT.has(word) && current !== null && Number.isInteger(current) && (/^\d{1,3}$/.test(words[i + 1] ?? "") || small(words[i + 1]) !== undefined)) {
      current = Number(`${current}.${small(words[++i]) ?? words[i]}`);
      i++;
      break;
    } else if (word === "darjan" || word === "dozen" || word === "दर्जन") {
      current = (current ?? 1) * 12;
      i++;
      break;
    } else if (FIXED.has(word) && current === null) {
      current = FIXED.get(word)!;
    } else if (small(word) !== undefined) {
      const n = small(word)!;
      if (current === null) current = n + lean;
      else if (current >= 100 && current % 100 === 0) current += n;
      else if (ONES.has(word) && current >= 20 && current % 10 === 0) current += n;
      else break;
    } else if (HUNDRED.has(word)) {
      current = (current ?? 1 + lean) * 100;
    } else if (THOUSAND.has(word)) {
      total += (current ?? 1 + lean) * 1000;
      current = null;
    } else break;
    i++;
  }
  if (current === null && !total) return null;
  return { value: total + (current ?? 0), used: i - start };
}
