import { z } from "zod";

export const HelperCount = z.object({
  name: z.string().trim().min(1).max(40),
  lines: z.array(z.object({ spoken: z.string().min(1).max(80), quantity: z.number().min(0).max(100_000).nullable(), unit: z.enum(["piece", "case", "unknown"]) })).min(1).max(40),
});
export const SlipReply = z.object({ bill: z.string().max(40), answer: z.enum(["agree", "send", "talk"]), text: z.string().trim().max(200) });
export type HelperCount = z.infer<typeof HelperCount>;
export type SlipReply = z.infer<typeof SlipReply>;

export interface Post<T> { id: string; at: string; body: T }
export interface Inbox { counts: Post<HelperCount>[]; replies: Post<SlipReply>[] }

export const ANSWERS: Record<SlipReply["answer"], string> = { agree: "Bill theek kar denge", send: "Baaki maal bhej denge", talk: "Phone par baat karni hai" };
