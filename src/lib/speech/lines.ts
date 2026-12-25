import type { LangId } from "@/lib/i18n/langs";
import { D, J, N, T } from "@/lib/i18n/say";
import { isLoose } from "@/lib/engine/loose";
import { matchProduct } from "@/lib/engine/match";
import type { CheckResult, CountLine, Finding, Product } from "@/lib/engine/types";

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

export const spokenName = (item: string, products: Product[]) =>
  N(products.find((p) => p.name === item)?.aliases.find((a) => /[\u0900-\u097F]/.test(a)) ?? item, item);
const short = (item: string) => item.replace(/\s+\d+\s?(kg|g|l|ml)$/i, "");
const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;
/** Loose goods are spoken in kilos or litres, everything else as a plain count. */
export const UNIT: Record<"kg" | "litre", [string, string]> = { kg: ["किलो", "kilo"], litre: ["लीटर", "litre"] };
const unitOf = (f: Finding) => (f.evidence.unit === "kg" || f.evidence.unit === "litre" ? UNIT[f.evidence.unit] : null);

/** Each number is said back, so a wrong one is heard at once. */
export function saidBack(lines: CountLine[], products: Product[]): Line {
  const all = lines.map((l) => {
    const p = matchProduct(l.spoken, products).product;
    const [hi, show] = [spokenName(p?.name ?? l.spoken, products), p?.name ?? l.spoken];
    const u = isLoose(l.unit) ? UNIT[l.unit] : l.unit === "sack" ? ["बोरी", "bori"] : null;
    return u ? { hi: T`${hi} ${l.quantity} ${u[0]}`, show: `${show} ${l.quantity} ${u[1]}` } : { hi: T`${hi} ${l.quantity}`, show: `${show} ${l.quantity}` };
  });
  return { hi: T`${J(all.map((x) => x.hi))}।`, show: `${all.map((x) => x.show).join(", ")}.` };
}

function one(f: Finding, products: Product[]): Line | null {
  const hi = spokenName(f.item, products);
  const name = short(f.item);
  const e = f.evidence;
  const u = unitOf(f);
  switch (f.kind) {
    case "short": {
      const billed = Number(e.billed) + Number(e.free ?? 0);
      if (u) return { hi: T`बिल में ${hi} ${billed} ${u[0]} है, आया ${e.counted} ${u[0]}।`, show: `Bill mein ${name} ${billed} ${u[1]} hai, aaya ${e.counted} ${u[1]}.` };
      return { hi: T`बिल में ${hi} ${billed} है, आपने ${e.counted} गिने।`, show: `Bill mein ${name} ${billed} hai, aapne ${e.counted} gine.` };
    }
    case "extra": return u ? { hi: T`${hi} ${e.more} ${u[0]} ज़्यादा आया है।`, show: `${name} ${e.more} ${u[1]} zyada aaya hai.` } : { hi: T`${hi} ${e.more} ज़्यादा आए हैं।`, show: `${name} ${e.more} zyada aaye hain.` };
    case "not_on_bill": return { hi: T`${hi} बिल में नहीं है।`, show: `${name} bill mein nahi hai.` };
    case "not_counted": return { hi: T`${hi} बिल में है, पर आपने गिना नहीं।`, show: `${name} bill mein hai, par aapne gina nahi.` };
    case "rate_up": return { hi: T`${hi} का रेट ${e.lastRate} से ${e.rate} हो गया।`, show: `${name} ka rate ${e.lastRate} se ${e.rate} ho gaya.` };
    case "rate_deal": return { hi: T`${e.supplier} ने ${hi} ${e.agreed} का बोला था, बिल में ${e.rate} है।`, show: `${e.supplier} ne ${name} ${e.agreed} ka bola tha, bill mein ${e.rate} hai.` };
    case "free_deal": return { hi: T`${hi} में ${e.buy} पर ${e.free} मुफ़्त तय था, ${e.missing} नहीं आए।`, show: `${name} mein ${e.buy} par ${e.free} free tay tha, ${e.missing} nahi aaye.` };
    case "over_order": return u ? { hi: T`${hi} ${e.ordered} ${u[0]} मंगाया था, ${e.more} ${u[0]} ज़्यादा भेजा है।`, show: `${name} ${e.ordered} ${u[1]} mangaya tha, ${e.more} ${u[1]} zyada bheja hai.` }
      : { hi: T`${hi} ${e.ordered} मंगाए थे, ${e.more} ज़्यादा भेजे हैं।`, show: `${name} ${e.ordered} mangaye the, ${e.more} zyada bheje hain.` };
    case "hand_back": return { hi: T`${hi} ${e.pieces} वापस जा रहे हैं।`, show: `${name} ${e.pieces} wapas ja rahe hain.` };
    case "line_sum": return { hi: T`${hi} का हिसाब ${e.worked} होना चाहिए, बिल में ${e.printed} है।`, show: `${name} ka hisaab ${e.worked} hona chahiye, bill mein ${e.printed} hai.` };
    case "bill_sum": return { hi: T`बिल का जोड़ ${e.worked} आता है, लिखा ${e.printed} है।`, show: `Bill ka jod ${e.worked} aata hai, likha ${e.printed} hai.` };
    case "ask_quantity": return { hi: T`${hi} कितने हैं?`, show: `${name} kitne hain?` };
    case "ask_unit": return u ? { hi: T`${hi} की एक बोरी में कितने ${u[0]} हैं?`, show: `${name} ki ek bori mein kitne ${u[1]} hain?` } : { hi: T`${hi} के एक डब्बे में कितने पीस हैं?`, show: `${name} ke ek dabbe mein kitne piece hain?` };
    case "ask_item": return { hi: T`${hi} कौन सा है?`, show: `${name} kaun sa hai?` };
    case "ask_rate": return { hi: T`${hi} का रेट साफ़ नहीं दिखा।`, show: `${name} ka rate saaf nahi dikha.` };
  }
}

const ORDER: Finding["kind"][] = ["short", "rate_deal", "free_deal", "ask_item", "ask_quantity", "ask_unit", "not_counted", "ask_rate", "line_sum", "bill_sum", "over_order", "rate_up", "not_on_bill", "extra", "hand_back"];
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
  const deal = result.findings.find((f) => f.kind === "rate_deal");
  const back = result.findings.find((f) => f.kind === "hand_back");
  if (deal || back) {
    // The word already given is the strongest thing to ask with, so the amount is the agreed one.
    const parts: Line[] = [];
    if (deal) {
      const [hi, name, e] = [spokenName(deal.item, products), short(deal.item), deal.evidence];
      parts.push({ hi: T`भैया, ${hi} ${e.agreed} का तय हुआ था, बिल में ${e.rate} है।`, show: `Bhaiya, ${name} ${e.agreed} ka tay hua tha, bill mein ${e.rate} hai.` });
    }
    if (missing) {
      const [hi, name, n, u] = [spokenName(missing.item, products), short(missing.item), missing.evidence.missing, unitOf(missing)];
      if (!deal) parts.push({ hi: "भैया,", show: "Bhaiya," });
      parts.push(u ? { hi: T`${hi} ${n} ${u[0]} कम है।`, show: `${name} ${n} ${u[1]} kam hai.` } : { hi: T`${hi} ${n} कम हैं।`, show: `${name} ${n} kam hain.` });
    }
    if (back) {
      const [hi, name, n, date] = [spokenName(back.item, products), short(back.item), back.evidence.pieces, String(back.evidence.date)];
      const shown = new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
      if (!deal && !missing) parts.push({ hi: "भैया,", show: "Bhaiya," });
      parts.push({ hi: T`${hi} की तारीख ${D(date)} है। ${n} वापस ले जाइए।`, show: `${name} ki tareekh ${shown} hai. ${n} wapas le jaiye.` });
    }
    const pay = result.agreed ?? result.payable;
    if (pay !== null) parts.push({ hi: T`बिल ${pay} का कर दीजिए।`, show: `Bill ${money(pay)} ka kar dijiye.` });
    return { hi: J(parts.map((x) => x.hi), " "), show: parts.map((x) => x.show).join(" ") };
  }
  if (missing) {
    const n = missing.evidence.missing;
    const hi = spokenName(missing.item, products);
    const pay = result.payable;
    const u = unitOf(missing);
    if (u) return {
      hi: T`भैया, ${hi} ${n} ${u[0]} कम है। बाकी दे दीजिए${pay !== null ? T`, या बिल ${pay} का कर दीजिए` : ""}।`,
      show: `Bhaiya, ${short(missing.item)} ${n} ${u[1]} kam hai. Baaki de dijiye${pay !== null ? `, ya bill ${money(pay)} ka kar dijiye` : ""}.`,
    };
    return {
      hi: T`भैया, ${hi} ${n} कम हैं। ${n} पैकेट दे दीजिए${pay !== null ? T`, या बिल ${pay} का कर दीजिए` : ""}।`,
      show: `Bhaiya, ${short(missing.item)} ${n} kam hain. ${n} packet de dijiye${pay !== null ? `, ya bill ${money(pay)} ka kar dijiye` : ""}.`,
    };
  }
  const gift = result.findings.find((f) => f.kind === "free_deal");
  if (gift) return {
    hi: T`भैया, ${spokenName(gift.item, products)} में ${gift.evidence.buy} पर ${gift.evidence.free} मुफ़्त तय था। ${gift.evidence.missing} पैकेट बाकी हैं।`,
    show: `Bhaiya, ${short(gift.item)} mein ${gift.evidence.buy} par ${gift.evidence.free} free tay tha. ${gift.evidence.missing} packet baaki hain.`,
  };
  const more = result.findings.find((f) => f.kind === "over_order" && !f.evidence.unit);
  if (more) return {
    hi: T`भैया, ${spokenName(more.item, products)} ${more.evidence.ordered} ही मंगाए थे। ${more.evidence.more} वापस ले जाइए।`,
    show: `Bhaiya, ${short(more.item)} ${more.evidence.ordered} hi mangaye the. ${more.evidence.more} wapas le jaiye.`,
  };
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
