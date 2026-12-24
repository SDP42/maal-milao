import { matchProduct } from "@/lib/engine/match";
import { N, T } from "@/lib/i18n/say";
import type { Bill, Product } from "@/lib/engine/types";
import { which } from "./book";
import type { Line } from "@/lib/speech/lines";

export const KINDS = ["damaged", "expired", "not_found", "price", "praise", "other"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAMES: Record<Kind, string> = { damaged: "Kharab ya phata", expired: "Purana maal", not_found: "Nahi mila", price: "Daam ki baat", praise: "Tareef", other: "Aur baat" };

export interface Feedback { id: string; at: string; text: string; kind: Kind; item: string | null; sample?: boolean }

export const SAMPLE_FEEDBACK: Feedback[] = [
  { id: "sample-f1", at: "2026-12-22T12:10:00.000Z", text: "Maggi ke do packet phate hue the.", kind: "damaged", item: "Maggi", sample: true },
  { id: "sample-f2", at: "2026-12-23T08:40:00.000Z", text: "Colgate nahi mila, kab aayega?", kind: "not_found", item: "Colgate", sample: true },
];

/** Complaints about quality, for goods on this bill. */
export function aboutBill(feedback: Feedback[], bill: Bill, products: Product[]): Feedback[] {
  const here = new Set(bill.lines.map((l) => matchProduct(l.text, products).product?.id).filter(Boolean));
  return feedback.filter((f) => (f.kind === "damaged" || f.kind === "expired") && f.item && here.has(matchProduct(f.item, products).product?.id));
}

export function feedbackLine(f: Feedback, products: Product[]): Line {
  const p = f.item ? matchProduct(f.item, products).product : null;
  const hi = N(p?.aliases.find((a) => /[\u0900-\u097F]/.test(a)) ?? f.item ?? "माल", p?.name ?? f.item ?? "Maal");
  return f.kind === "expired"
    ? { hi: T`भैया, एक ग्राहक ने ${hi} पुराना बताया है। तारीख़ देखकर दीजिए।`, show: `Bhaiya, ek grahak ne ${f.item} purana bataya hai. Tareekh dekhkar dijiye.` }
    : { hi: T`भैया, एक ग्राहक ने ${hi} के पैकेट ख़राब बताए हैं। अच्छे पैकेट दीजिए।`, show: `Bhaiya, ek grahak ne ${f.item} ke packet kharab bataye hain. Achhe packet dijiye.` };
}

const KEY = "maal-milao-shop-key";
/** A private key made on this phone. The public code in the QR is worked out from it and cannot be reversed. */
export function shopKey(): string {
  // The sample shop and a real one never share an inbox.
  const slot = which() === "own" ? `${KEY}-own` : KEY;
  let key = localStorage.getItem(slot);
  if (!key) localStorage.setItem(slot, (key = crypto.randomUUID() + crypto.randomUUID()));
  return key;
}
/** Customers, helpers and suppliers each get a different code, so one link cannot be used for another job. */
export type Door = "customer" | "count" | "slip";
export async function shopCode(key: string, door: Door = "customer"): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(door === "customer" ? key : `${key}:${door}`));
  return [...new Uint8Array(hash)].slice(0, 10).map((b) => b.toString(16).padStart(2, "0")).join("");
}
