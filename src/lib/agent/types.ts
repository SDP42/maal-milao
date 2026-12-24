import { z } from "zod";
import type { Line } from "@/lib/speech/lines";

export const READS = ["dues", "last_rate", "last_delivery", "problems", "stock", "forecast", "order_plan", "sales", "khata", "search_notes", "brief", "profit", "expiry", "customer_orders", "day_report", "how_to", "events", "advice", "money_ahead", "slow_stock", "claims"] as const;
export const WRITES = ["sell", "credit", "finished", "shelf_count", "note_expiry"] as const;
export const OPENS = ["new_delivery", "dashboard", "count_cash", "call_supplier", "show_customers", "automate"] as const;
export const TOOLS = [...READS, ...WRITES, ...OPENS] as const;
export type Tool = (typeof TOOLS)[number];

export const JOB_IDS = ["open_day", "restock", "reminders", "clear_old", "delivery_prep", "close_day", "festival_prep", "money_plan", "stop_leaks"] as const;
export type JobId = (typeof JOB_IDS)[number];

const text = z.string().max(120).nullish().transform((v) => v || null);
export const Call = z.object({
  tool: z.enum(TOOLS), item: text, supplier: text, customer: text, query: text,
  period: z.enum(["today", "yesterday", "week"]).nullish().transform((v) => v ?? null),
  amount: z.number().min(0).max(1_000_000).nullish().transform((v) => v ?? null),
  date: z.string().max(10).nullish().transform((v) => v || null),
  direction: z.enum(["took", "paid"]).nullish().transform((v) => v ?? null),
  job: z.enum(JOB_IDS).nullish().transform((v) => v ?? null),
  pay: z.enum(["cash", "upi", "khata"]).nullish().transform((v) => v ?? null),
  lines: z.array(z.object({ item: z.string().max(80), pieces: z.number().min(0).max(10_000) })).max(12).nullish().transform((v) => v ?? []),
});
export type Call = z.infer<typeof Call>;

export const Step = z.object({
  /** "ignore" means the words were not meant for the assistant. */
  kind: z.enum(["calls", "answer", "ignore"]),
  calls: z.array(Call).max(4).nullish().transform((v) => v ?? []),
  /** True when the tool's own sentence is already a full answer. */
  enough: z.boolean().nullish().transform((v) => v ?? false),
  hi: z.string().max(500).nullish().transform((v) => v ?? ""),
  show: z.string().max(500).nullish().transform((v) => v ?? ""),
  own: z.string().max(600).nullish().transform((v) => v || null),
  sources: z.array(z.string().max(60)).max(12).nullish().transform((v) => v ?? []),
});
export type Step = z.infer<typeof Step>;

export interface Source { id: string; label: string }
/** The part of the shop an answer is about, so the screen can turn to it. */
export type Panel = "sales" | "khata" | "stock" | "dues" | "orders" | "customers" | "cash" | "call" | "suppliers" | "profit" | "expiry" | "requests" | "report" | "jobs";
export type Action =
  | { do: "sell"; lines: { productId: string; item: string; pieces: number; price: number }[]; pay: "cash" | "upi" | "khata"; customer: string | null; total: number }
  | { do: "credit"; customer: string; amount: number }
  | { do: "finished"; productId: string }
  | { do: "shelf_count"; productId: string; pieces: number }
  | { do: "note_expiry"; productId: string; date: string; pieces: number | null }
  | { do: "set_price"; productId: string; item: string; price: number }
  | { do: "run"; job: JobId; supplier: string | null }
  | { do: "many"; calls: Call[] }
  | { do: "open"; panel: Panel | "delivery" | "dashboard" };

export interface Found { tool: Tool; say: Line; facts: unknown; sources: Source[]; panel: Panel | null; lit: string | null; action: Action | null }
export interface Reply { say: Line; sources: Source[]; panel: Panel | null; lit: string | null; action: Action | null; trail: Tool[]; grounded: boolean }
