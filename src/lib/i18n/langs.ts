/** The 22 scheduled languages and English. `voice` is false where our speech service can hear the language but not speak it. */
export const LANGS = [
  ["hinglish", "Hinglish", "Hinglish", true], ["hi-IN", "हिन्दी", "Hindi", true], ["en-IN", "English", "English", true],
  ["bn-IN", "বাংলা", "Bengali", true], ["te-IN", "తెలుగు", "Telugu", true], ["mr-IN", "मराठी", "Marathi", true], ["ta-IN", "தமிழ்", "Tamil", true],
  ["gu-IN", "ગુજરાતી", "Gujarati", true], ["kn-IN", "ಕನ್ನಡ", "Kannada", true], ["ml-IN", "മലയാളം", "Malayalam", true], ["pa-IN", "ਪੰਜਾਬੀ", "Punjabi", true], ["od-IN", "ଓଡ଼ିଆ", "Odia", true],
  ["ur-IN", "اردو", "Urdu", false], ["as-IN", "অসমীয়া", "Assamese", false], ["mai-IN", "मैथिली", "Maithili", false], ["ne-IN", "नेपाली", "Nepali", false], ["kok-IN", "कोंकणी", "Konkani", false],
  ["sd-IN", "سنڌي", "Sindhi", false], ["ks-IN", "کٲشُر", "Kashmiri", false], ["doi-IN", "डोगरी", "Dogri", false], ["sa-IN", "संस्कृतम्", "Sanskrit", false], ["brx-IN", "बर'", "Bodo", false],
  ["mni-IN", "ꯃꯩꯇꯩꯂꯣꯟ", "Manipuri", false], ["sat-IN", "ᱥᱟᱱᱛᱟᱲᱤ", "Santali", false],
] as const;
export type LangId = (typeof LANGS)[number][0];
export const RTL = new Set<LangId>(["ur-IN", "sd-IN", "ks-IN"]);
export const canSpeak = (id: LangId) => LANGS.find((l) => l[0] === id)?.[3] ?? false;
/** Languages the second voice service lists. It is slower, so it speaks only when the phone itself cannot. */
export const SECOND_VOICE = new Set<LangId>(["hinglish", "hi-IN", "en-IN", "bn-IN", "te-IN", "mr-IN", "ta-IN", "gu-IN", "kn-IN", "ml-IN", "pa-IN", "od-IN", "as-IN", "mai-IN", "ne-IN", "ks-IN", "mni-IN", "sat-IN"]);
export const isLang = (id: unknown): id is LangId => LANGS.some((l) => l[0] === id);
