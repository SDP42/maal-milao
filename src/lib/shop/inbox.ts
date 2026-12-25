import { z } from "zod";

export const HelperCount = z.object({
  name: z.string().trim().min(1).max(40),
  lines: z.array(z.object({ spoken: z.string().min(1).max(80), quantity: z.number().min(0).max(100_000).nullable(), unit: z.enum(["piece", "case", "sack", "kg", "litre", "unknown"]) })).min(1).max(40),
});
export const SlipReply = z.object({ bill: z.string().max(40), answer: z.enum(["agree", "send", "talk"]), text: z.string().trim().max(200) });
/** What a customer wants kept ready. A name to call out, and nothing else about them. */
export const CustomerOrder = z.object({ name: z.string().trim().min(1).max(40), lines: z.array(z.object({ item: z.string().trim().min(1).max(80), pieces: z.number().int().min(1).max(200) })).min(1).max(30) });
export type CustomerOrder = z.infer<typeof CustomerOrder>;
export type HelperCount = z.infer<typeof HelperCount>;
export type SlipReply = z.infer<typeof SlipReply>;

export interface Post<T> { id: string; at: string; body: T }
export interface Inbox { counts: Post<HelperCount>[]; replies: Post<SlipReply>[]; orders: Post<CustomerOrder>[] }

export const ANSWERS: Record<SlipReply["answer"], string> = { agree: "Bill theek kar denge", send: "Baaki maal bhej denge", talk: "Phone par baat karni hai" };
