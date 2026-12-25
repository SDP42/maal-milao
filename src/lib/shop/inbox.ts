import { z } from "zod";
import { parseCount } from "@/lib/engine/count";
import { isLoose, LABEL, round, sizeIn } from "@/lib/engine/loose";
import { matchProduct } from "@/lib/engine/match";
import type { Product } from "@/lib/engine/types";

export const HelperCount = z.object({
  name: z.string().trim().min(1).max(40),
  lines: z.array(z.object({ spoken: z.string().min(1).max(80), quantity: z.number().min(0).max(100_000).nullable(), unit: z.enum(["piece", "case", "sack", "kg", "litre", "unknown"]) })).min(1).max(40),
});
export const SlipReply = z.object({ bill: z.string().max(40), answer: z.enum(["agree", "send", "talk"]), text: z.string().trim().max(200) });
/** What a customer wants kept ready. A name to call out, and nothing else about them. */
export const CustomerOrder = z.object({ name: z.string().trim().min(1).max(40), lines: z.array(z.object({ item: z.string().trim().min(1).max(80), pieces: z.number().int().min(1).max(200), /** Asked for by weight or by the box, so it has no price per piece. */ amount: z.number().positive().max(1000).optional(), unit: z.enum(["case", "sack", "kg", "litre"]).optional() })).min(1).max(30) });
export type CustomerOrder = z.infer<typeof CustomerOrder>;
export type Want = CustomerOrder["lines"][number];
/** What a customer asked for. "Do kilo namak" is two packets where the shop keeps 1 kilo packets, and two kilos where it does not. */
export const wantsIn = (text: string, goods: Product[]): Want[] => parseCount(text).flatMap((l): Want[] => {
  const p = matchProduct(l.spoken, goods).product;
  const item = (p?.name ?? l.spoken).trim();
  const n = l.quantity ?? 1;
  if (!item || !(n > 0)) return [];
  if (l.unit === "piece" || l.unit === "unknown") return n <= 200 ? [{ item, pieces: Math.max(1, Math.round(n)) }] : [];
  const size = p && sizeIn(p.name);
  const pieces = isLoose(l.unit) ? (size?.unit === l.unit ? round(n / size.value) : null) : l.unit === "case" && p?.packSize ? n * p.packSize : null;
  if (pieces && Number.isInteger(pieces) && pieces <= 200) return [{ item, pieces }];
  return n <= 1000 ? [{ item, pieces: 1, amount: n, unit: l.unit }] : [];
});
export const wantText = (w: Want) => (w.unit ? `${w.item} ${w.amount} ${LABEL[w.unit]}` : `${w.item} ${w.pieces}`);
export type HelperCount = z.infer<typeof HelperCount>;
export type SlipReply = z.infer<typeof SlipReply>;

export interface Post<T> { id: string; at: string; body: T }
export interface Inbox { counts: Post<HelperCount>[]; replies: Post<SlipReply>[]; orders: Post<CustomerOrder>[] }

export const ANSWERS: Record<SlipReply["answer"], string> = { agree: "Bill theek kar denge", send: "Baaki maal bhej denge", talk: "Phone par baat karni hai" };
