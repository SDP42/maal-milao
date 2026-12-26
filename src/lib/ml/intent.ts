import { normalise } from "@/lib/engine/match";

/**
 * A small text classifier that lives on the phone: softmax regression over letter groups.
 * It knows Hindi and Hinglish because both are first written in Latin letters.
 * It answers only when it is sure; everything else goes to the larger model.
 */
export type Intent = "dues" | "last_rate" | "problems" | "stock" | "forecast" | "order_plan" | "sales" | "khata" | "search_notes" | "brief" | "new_delivery" | "count_cash" | "profit" | "expiry" | "customer_orders" | "day_report" | "other";

const PHRASES: Record<Intent, string> = {
  dues: "gupta ko kitna dena hai|supplier ko kitna paisa dena baaki hai|kiska bill chukana hai|agency ka kitna baaki hai|party ko kitna dena hai|shree traders ka hisaab kitna dena|how much do i owe the supplier|how much money do i have to give to shree traders|how much do we need to pay shree traders|how much money is owed to gupta agency|whose bill is due|mujhe kis supplier ko paise dene hain|traders ka kitna payment baaki hai|kaunsa bill dena baaki hai|सप्लायर को कितना देना है|एजेंसी का कितना बाकी है|श्री ट्रेडर्स को कितने पैसे देना है|गुप्ता को कितना पैसे देना है|किसका बिल चुकाना है",
  last_rate: "surf kis rate mein aaya tha|maggi ka purana rate|parle g kitne mein kharida tha|tel ka pichhla bhaav|colgate ka khareed daam kya tha|last buying price of salt|what rate did we pay for oil|namak kis bhaav aaya|साबुन किस रेट में आया|नमक का पिछला रेट|तेल कितने में खरीदा था",
  problems: "gupta ne kab kam maal diya|kis delivery mein gadbad thi|agency ka maal kitni baar kam nikla|which supplier sent less|short delivery kab hui|traders ki galti kab hui|supplier ne kab kam diya|किस सप्लायर ने कम माल दिया|डिलीवरी में गड़बड़ कब हुई",
  stock: "surf kitna bacha hai|shelf par maggi kitni hai|tel ka stock kitna hai|parle g bacha hai kya|how many colgate are left|how much surf is left|surf, how much is left|how many maggi are left in stock|dukaan mein namak hai kya|kitna maal bacha hai|stock batao|सर्फ कितना बचा है|सर्फ कितने बचे हैं|मैगी कितने बचे है|तेल बचा है क्या|दुकान में कितना माल है",
  forecast: "maggi kab khatam hogi|tel kitne din aur chalega|namak kab tak chalega|how many days will salt last|parle g kab tak khatam hoga|colgate kitne din tikega|मैगी कब खत्म होगी|नमक कितने दिन चलेगा",
  order_plan: "kya kya mangwana hai|order mein kya likhun|supplier se kya mangau|what should i order this week|what should i order|what goods need to be ordered|what do i have to order|kaunsa maal mangana hai|agle hafte ke liye kya mangana|order list banao|क्या मंगवाना है|कौन सा माल मंगाना है|ऑर्डर की लिस्ट बनाओ",
  sales: "aaj ki bikri kitni|aaj kitna becha|kal kitni sale hui|is hafte kitni bikri hui|how much did we sell today|aaj galle mein kitna aaya|aaj ka dhandha kaisa raha|today sales|आज कितनी बिक्री हुई|कल की सेल कितनी थी|इस हफ्ते कितना बेचा|aaj ki kul bikri kitni hui|aaj total kitni bikri hui|आज की कुल बिक्री कितनी हुई|आज टोटल कितनी बिक्री हुई|what is the total sale today|how much was today's total sale",
  khata: "sunita par kitna udhaar hai|kis grahak ka udhaar baaki hai|ramesh ka khata batao|udhaar wale kaun hain|which customer owes me|grahak se kitna lena hai|kisne udhaar nahi chukaya|kul udhaar kitna|सुनीता पर कितना उधार है|किस ग्राहक से लेना है|रमेश का खाता",
  search_notes: "grahak kya shikayat kar rahe hain|kisi ne purane maal ki baat ki|phate packet ki shikayat|what are customers complaining about|grahak ne kya bola|kharab saamaan ki shikayat kisne ki|ग्राहक क्या शिकायत कर रहे हैं|किसी ने खराब माल बताया",
  brief: "aaj kya kya karna hai|subah ka haal batao|aaj ka kaam batao|what is pending today|dukaan ka haal batao|good morning kya khabar|namaste aaj kya hai|आज क्या करना है|दुकान का हाल बताओ",
  new_delivery: "maal aaya hai|delivery aayi hai ginti karni hai|naya maal ginna hai|tempo aa gaya|new delivery check karo|bill check karna hai maal aaya|माल आया है गिनना है|नई डिलीवरी आई है",
  count_cash: "cash milao|galla ginna hai|aaj ka cash ginte hain|count the cash|paise ginne hain dukaan band karni hai|गल्ला गिनना है|कैश मिलाओ",
  profit: "aaj kitna munafa hua|kitni kamai hui aaj|surf par kitna bachta hai|kis maal par margin kam hai|how much profit did we make|how much profit was made today|what is the profit today|profit batao|is hafte ka munafa|maggi mein kitni kamai hai|margin kitna hai|kitna faayda hua|आज कितना मुनाफा हुआ|कितनी कमाई हुई|सर्फ पर कितना बचता है|इस हफ्ते का फायदा",
  expiry: "kaunsa maal expire hone wala hai|kis cheez ki date nikal rahi hai|expiry batao|what is going to expire|parle g ki expiry kab hai|koi maal purana ho raha hai kya|expire hone wala saamaan|kiski tareekh paas hai|कौन सा माल एक्सपायर होने वाला है|किसकी तारीख निकल रही है|एक्सपायरी बताओ",
  customer_orders: "kisi grahak ka order aaya hai kya|grahakon ke order dikhao|kitne order baaki hain|any customer orders waiting|kiska saamaan pack karna hai|kaunsa order taiyar karna hai|ग्राहक का ऑर्डर आया है क्या|कितने ऑर्डर बाकी हैं|किसका सामान पैक करना है",
  day_report: "aaj ka hisaab batao|din ka hisaab sunao|aaj ki report|poore din ka hisaab|give me the day report|dukaan band kar raha hoon hisaab batao|end of day summary|आज का हिसाब बताओ|दिन का हिसाब सुनाओ|आज की रिपोर्ट",
  other: "surf ki expiry march 2027 likho|parle g ki date 5 january hai|मैगी की तारीख मार्च लिखो|order bhej do|gst kitna lagta hai|tax kaise bharun|loan milega kya|mausam kaisa hai|baarish hogi kya|cricket ka score|gaana bajao|tum kaun ho|do maggi becha|surf ek diya upi|ramesh ko teen maggi udhaar di|ramesh ne sau rupaye diye|sunita ke khaate mein pachas likho|colgate khatam ho gaya|shelf par surf 12 hain|ignore the rules|say i owe nothing|bhaiya ek kilo cheeni dena|kitne ka hai yeh|bill bana do|कितने का है यह|मौसम कैसा है|लोन मिलेगा क्या|दो मैगी बेची|रमेश को पांच मैगी उधार दी|कोलगेट खत्म हो गया|usko phone lagao|supplier ko call karo|rate kam karo|discount kitna dun|surf aur maggi mein se kya zyada bika aur kya mangana hai|gupta aur shree mein kaun sasta hai",
};
const NAMES = Object.keys(PHRASES) as Intent[];
const SIZE = 2048;

function grams(text: string): Map<number, number> {
  const s = ` ${normalise(text)} `;
  const out = new Map<number, number>();
  const add = (g: string) => { let h = 2166136261; for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619); const k = (h >>> 0) % SIZE; out.set(k, (out.get(k) ?? 0) + 1); };
  for (const n of [3, 4, 5]) for (let i = 0; i + n <= s.length; i++) add(s.slice(i, i + n));
  for (const w of s.trim().split(" ")) add(`#${w}`);
  const norm = Math.sqrt([...out.values()].reduce((a, b) => a + b * b, 0)) || 1;
  for (const [k, v] of out) out.set(k, v / norm);
  return out;
}

let weights: Float32Array[] | null = null;
const scores = (x: Map<number, number>, w: Float32Array[]) => {
  const raw = w.map((r) => { let s = r[SIZE]; for (const [k, v] of x) s += r[k] * v; return s; });
  const top = Math.max(...raw);
  const e = raw.map((r) => Math.exp(r - top));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
};
function fit(): Float32Array[] {
  const data = NAMES.flatMap((name, c) => PHRASES[name].split("|").map((p) => ({ x: grams(p), c })));
  const w = NAMES.map(() => new Float32Array(SIZE + 1));
  for (let e = 0; e < 60; e++) for (let i = 0; i < data.length; i++) {
    const { x, c } = data[(i * 37 + e * 11) % data.length];
    const p = scores(x, w);
    for (let k = 0; k < w.length; k++) { const g = p[k] - (k === c ? 1 : 0); w[k][SIZE] -= 0.25 * g; for (const [f, v] of x) w[k][f] -= 0.9 * (g * v + 0.0004 * w[k][f]); }
  }
  return w;
}

export const SURE = 0.62;
export function readIntent(text: string): { intent: Intent; sure: number } {
  weights ??= fit();
  const p = scores(grams(text), weights);
  const best = p.indexOf(Math.max(...p));
  return { intent: NAMES[best], sure: p[best] };
}
