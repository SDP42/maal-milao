/** Small rules for spoken turns. They run on the phone, so a "nahi" is never left to a model. */
const NO = /(^|\s)(nahi+n?|nahin|na|no|nope|mat|ruko|rehne|cancel|galat|don'?t|stop|नहीं|नही|ना|मत|रुको|रहने|ग़लत|गलत)(?=$|[\s,.।!?])/i;
const YES = /(^|\s)(haa+n?|han|ha|ji|yes|yeah|yep|ok|okay|theek|thik|sahi|likho|likh|kar do|हाँ|हां|हा|जी|ठीक|सही|लिख|लिखो|कर दो)(?=$|[\s,.।!?])/i;

/** The same two words in the other languages of the shop. Each is written in its own script, so they cannot be mixed up. */
const NO_OWN = /(^|\s)(না|নাহ|নহয়|নালাগে|কৰিব নালাগে|కాదు|వద్దు|లేదు|नाही|नको|होइन|छैन|हुँदैन|पर्दैन|இல்லை|இல்ல|வேண்டாம்|வேணாம்|ના|નહીં|નહિ|નથી|ಇಲ್ಲ|ಬೇಡ|അല്ല|ഇല്ല|വേണ്ട|ਨਹੀਂ|ਨਹੀ|ਨਾ|ନା|ନାହିଁ|ନାହି|نہیں|نہ|نه|مت|نا)(?=$|[\s,.।!?،۔])/;
const YES_OWN = /(^|\s)(হ্যাঁ|হ্যা|হাঁ|হয়|ঠিক|అవును|సరే|होय|बरोबर|हुन्छ|ठिक|ஆமா|ஆமாம்|ஆம்|சரி|હા|હાં|બરાબર|ઠીક|ಹೌದು|ಸರಿ|ಆಯ್ತು|അതെ|അതേ|ശരി|ഉവ്വ്|ਹਾਂ|ਹਾਂਜੀ|ਠੀਕ|ਜੀ|ହଁ|ହଁ|ଠିକ|ہاں|جی|ٹھیک|ها|هائو|ٺيڪ)(?=$|[\s,.।!?،۔])/;
/** "हो" is yes in Marathi and Nepali but an ordinary verb in Hindi, so it counts only on its own. */
const YES_ALONE = /^हो[\s,.।!]*$/;

/** A long sentence is a new request, not an answer. "Haan... nahi" counts as no. */
export function yesNo(text: string): "yes" | "no" | null {
  const t = text.normalize("NFC").trim();
  if (!t || t.split(/\s+/).length > 6 || /\p{Nd}/u.test(t)) return null;
  // "Haan, likh do na" is a polite yes. The "na" at its end is not a refusal.
  const kind = t.replace(/\s+(na|ना)[\s.!।]*$/i, "");
  if (kind !== t && YES.test(kind) && !NO.test(kind)) return "yes";
  return NO.test(t) || NO_OWN.test(t) ? "no" : YES.test(t) || YES_OWN.test(t) || YES_ALONE.test(t) ? "yes" : null;
}

const CALLED = /munsh?[iey]+|मुंशी|मुन्शी|मुनीम|মুন্সি|মুনশি|মুন্সী|મુનશી|ਮੁਨਸ਼ੀ|முன்ஷி|మున్షీ|ಮುನ್ಶಿ|മുൻഷി|ମୁନ୍ସି|منشی|منشي|\b(hey|hello|oh) (clerk|accountant)\b/i;
export const isCalled = (...texts: string[]) => texts.some((t) => CALLED.test(t));
/** Drops the name, so "Munshi, Surf kitna hai" becomes the question alone. */
export const withoutName = (text: string) => text.replace(CALLED, " ").replace(/^[\s,।.!]*(ji|जी|bhai|भाई)?[\s,।.!]+/i, "").trim();
export const isUndo = (text: string) => text.trim().split(/\s+/).length <= 6 && /(wapas lo|hata do|hatao|undo|galat likha|mita do|वापस लो|हटा दो|हटाओ|मिटा दो|गलत लिखा)/i.test(text);
export const isBye = (text: string) => text.trim().split(/\s+/).length <= 5 && /(so ja|bas karo|band ho ja|mic band|good ?bye|सो जा|बस करो|माइक बंद)/i.test(text);
