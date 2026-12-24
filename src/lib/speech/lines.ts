import type { LangId } from "@/lib/i18n/langs";
import { J, N, T } from "@/lib/i18n/say";
import type { CheckResult, Finding, Product } from "@/lib/engine/types";

export type Persona = "busy" | "new" | "silent";

export const PERSONAS: Record<Persona, { name: string; note: string }> = {
  busy: { name: "Seedhi baat", note: "Sirf galti, ek line mein" },
  new: { name: "Samjhakar", note: "Har kadam batao" },
  silent: { name: "Chup-chaap", note: "Sirf screen par, awaaz nahi" },
};

export interface Line {
  /** Devanagari, for the voice. */
  hi: string;
  /** Latin script, for the screen. */
  show: string;
  /** Written directly in another language by the assistant, after its figures were checked. */
  own?: Partial<Record<LangId, string>>;
}

const spokenName = (item: string, products: Product[]) =>
  N(products.find((p) => p.name === item)?.aliases.find((a) => /[\u0900-\u097F]/.test(a)) ?? item, item);
const short = (item: string) => item.replace(/\s+\d+\s?(kg|g|l|ml)$/i, "");
const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function one(f: Finding, products: Product[]): Line | null {
  const hi = spokenName(f.item, products);
  const name = short(f.item);
  const e = f.evidence;
  switch (f.kind) {
    case "short": {
      const billed = Number(e.billed) + Number(e.free ?? 0);
      return { hi: T`बिल में ${hi} ${billed} है, आपने ${e.counted} गिने।`, show: `Bill mein ${name} ${billed} hai, aapne ${e.counted} gine.` };
    }
    case "extra": return { hi: T`${hi} ${e.more} ज़्यादा आए हैं।`, show: `${name} ${e.more} zyada aaye hain.` };
    case "not_on_bill": return { hi: T`${hi} बिल में नहीं है।`, show: `${name} bill mein nahi hai.` };
    case "not_counted": return { hi: T`${hi} बिल में है, पर आपने गिना नहीं।`, show: `${name} bill mein hai, par aapne gina nahi.` };
    case "rate_up": return { hi: T`${hi} का रेट ${e.lastRate} से ${e.rate} हो गया।`, show: `${name} ka rate ${e.lastRate} se ${e.rate} ho gaya.` };
    case "line_sum": return { hi: T`${hi} का हिसाब ${e.worked} होना चाहिए, बिल में ${e.printed} है।`, show: `${name} ka hisaab ${e.worked} hona chahiye, bill mein ${e.printed} hai.` };
    case "bill_sum": return { hi: T`बिल का जोड़ ${e.worked} आता है, लिखा ${e.printed} है।`, show: `Bill ka jod ${e.worked} aata hai, likha ${e.printed} hai.` };
    case "ask_quantity": return { hi: T`${hi} कितने हैं?`, show: `${name} kitne hain?` };
    case "ask_unit": return { hi: T`${hi} के एक डब्बे में कितने पीस हैं?`, show: `${name} ke ek dabbe mein kitne piece hain?` };
    case "ask_item": return { hi: T`${hi} कौन सा है?`, show: `${name} kaun sa hai?` };
    case "ask_rate": return { hi: T`${hi} का रेट साफ़ नहीं दिखा।`, show: `${name} ka rate saaf nahi dikha.` };
  }
}

const ORDER: Finding["kind"][] = ["short", "ask_item", "ask_quantity", "ask_unit", "not_counted", "ask_rate", "line_sum", "bill_sum", "rate_up", "not_on_bill", "extra"];
const rank = (f: Finding) => ORDER.indexOf(f.kind);

export function resultLine(result: CheckResult, products: Product[], persona: Persona): Line {
  const found = [...result.findings].sort((a, b) => rank(a) - rank(b) || (b.rupees ?? 0) - (a.rupees ?? 0));
  if (!found.length) {
    return { hi: T`सब सही है। ${result.payable} रुपये।`, show: `Sab sahi hai. ${money(result.payable ?? 0)}.` };
  }
  const said = found.map((f) => one(f, products)).filter((l): l is Line => !!l).slice(0, persona === "new" ? 4 : 2);
  const more = found.length - said.length;
  const end = more > 0 ? { hi: T` और ${more} बात देखिए।`, show: ` Aur ${more} baat dekhiye.` } : { hi: "", show: "" };
  const help = persona === "new" && result.payable !== null
    ? { hi: T` जो माल आया, उसका ${result.payable} रुपये बनता है। ठीक लगे तो हाँ बोलिए।`, show: ` Jo maal aaya, uska ${money(result.payable)} banta hai. Theek lage toh "haan" boliye.` }
    : { hi: "", show: "" };
  return {
    hi: T`रुकिए। ${J(said.map((l) => l.hi), " ")}${end.hi}${help.hi}`,
    show: `Rukiye. ${said.map((l) => l.show).join(" ")}${end.show}${help.show}`,
  };
}

/** One polite sentence for the delivery person. It asks; it never accuses. */
export function politeLine(result: CheckResult, products: Product[]): Line | null {
  const missing = result.findings.find((f) => f.kind === "short");
  if (missing) {
    const n = missing.evidence.missing;
    const hi = spokenName(missing.item, products);
    const pay = result.payable;
    return {
      hi: T`भैया, ${hi} ${n} कम हैं। ${n} पैकेट दे दीजिए${pay !== null ? T`, या बिल ${pay} का कर दीजिए` : ""}।`,
      show: `Bhaiya, ${short(missing.item)} ${n} kam hain. ${n} packet de dijiye${pay !== null ? `, ya bill ${money(pay)} ka kar dijiye` : ""}.`,
    };
  }
  const rate = result.findings.find((f) => f.kind === "rate_up");
  if (rate) {
    const hi = spokenName(rate.item, products);
    return {
      hi: T`भैया, ${hi} पिछली बार ${rate.evidence.lastRate} का था। रेट क्यों बढ़ा?`,
      show: `Bhaiya, ${short(rate.item)} pichhli baar ${rate.evidence.lastRate} ka tha. Rate kyun badha?`,
    };
  }
  const sum = result.findings.find((f) => f.kind === "bill_sum" || f.kind === "line_sum");
  return sum ? { hi: "भैया, बिल का जोड़ एक बार फिर देख लीजिए।", show: "Bhaiya, bill ka jod ek baar phir dekh lijiye." } : null;
}
