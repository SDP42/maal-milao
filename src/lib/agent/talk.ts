/** Small rules for spoken turns. They run on the phone, so a "nahi" is never left to a model. */
const NO = /(^|\s)(nahi+n?|nahin|na|no|nope|mat|ruko|rehne|cancel|galat|don'?t|stop|नहीं|नही|ना|मत|रुको|रहने|ग़लत|गलत)(?=$|[\s,.।!?])/i;
const YES = /(^|\s)(haa+n?|han|ha|ji|yes|yeah|yep|ok|okay|theek|thik|sahi|likho|likh|kar do|हाँ|हां|हा|जी|ठीक|सही|लिख|लिखो|कर दो)(?=$|[\s,.।!?])/i;

/** A long sentence is a new request, not an answer. "Haan... nahi" counts as no. */
export function yesNo(text: string): "yes" | "no" | null {
  const t = text.trim();
  if (!t || t.split(/\s+/).length > 6 || /\d/.test(t)) return null;
  return NO.test(t) ? "no" : YES.test(t) ? "yes" : null;
}

const CALLED = /munsh?[iey]+|मुंशी|मुन्शी|मुनीम|মুন্সি|মুনশি|মুন্সী|મુનશી|ਮੁਨਸ਼ੀ|முன்ஷி|మున్షీ|ಮುನ್ಶಿ|മുൻഷി|ମୁନ୍ସି|منشی|منشي|\b(hey|hello|oh) (clerk|accountant)\b/i;
export const isCalled = (...texts: string[]) => texts.some((t) => CALLED.test(t));
/** Drops the name, so "Munshi, Surf kitna hai" becomes the question alone. */
export const withoutName = (text: string) => text.replace(CALLED, " ").replace(/^[\s,।.!]*(ji|जी|bhai|भाई)?[\s,।.!]+/i, "").trim();
export const isUndo = (text: string) => text.trim().split(/\s+/).length <= 6 && /(wapas lo|hata do|hatao|undo|galat likha|mita do|वापस लो|हटा दो|हटाओ|मिटा दो|गलत लिखा)/i.test(text);
export const isBye = (text: string) => text.trim().split(/\s+/).length <= 5 && /(so ja|bas karo|band ho ja|mic band|good ?bye|सो जा|बस करो|माइक बंद)/i.test(text);
