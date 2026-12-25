import { z } from "zod";
import type { Agreed } from "@/lib/engine/types";
import type { Line } from "@/lib/speech/lines";

export const READS = ["dues", "last_rate", "last_delivery", "problems", "stock", "forecast", "order_plan", "sales", "khata", "search_notes", "brief", "profit", "expiry", "customer_orders", "day_report", "how_to", "events", "advice", "money_ahead", "slow_stock", "claims", "show_screen", "scheme_check", "raise_check", "spend_plan", "credit_check", "count_list", "deals"] as const;
export const WRITES = ["sell", "credit", "finished", "shelf_count", "note_expiry", "set_price", "cash_in_hand", "drawer", "paid_supplier", "claim", "upi_arrived", "paper", "order_given", "missed", "deal", "claim_days"] as const;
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
/** Where in the app something lives. */
export type Place = `aage/${"do" | "events" | "money" | "goods" | "people" | "papers"}` | `bahi/${"dena" | "maal" | "supplier" | "grahak"}` | `aaj/${Panel | "helper"}` | "dashboard" | "dukaan" | "shuru" | "aaj";
/** What the screen should turn to while something is said: the card with this mark, and figures the owner named. */
export interface Look { place: Place; mark?: string; fill?: { budget?: number; item?: string; price?: number; buy?: number; free?: number } }
/** One stop on a spoken walk through the screens. */
export interface Stop { look: Look; say: Line }
export type Action =
  | { do: "sell"; lines: { productId: string; item: string; pieces: number; price: number }[]; pay: "cash" | "upi" | "khata"; customer: string | null; total: number }
  | { do: "credit"; customer: string; amount: number }
  | { do: "finished"; productId: string }
  | { do: "shelf_count"; productId: string; pieces: number }
  | { do: "note_expiry"; productId: string; date: string; pieces: number | null }
  | { do: "set_price"; productId: string; item: string; price: number }
  | { do: "cash_in_hand"; amount: number }
  | { do: "drawer"; expected: number; counted: number }
  | { do: "paid_supplier"; supplier: string; deliveries: string[] }
  | { do: "claim"; supplier: string; productId: string; item: string; pieces: number; rupees: number | null; kind: "expiry" | "damage" | "free" }
  | { do: "upi_arrived"; ids: string[] }
  | { do: "paper"; name: string; until: string }
  | { do: "order_given"; id: string }
  | { do: "deal"; deal: Omit<Agreed, "at"> }
  | { do: "claim_days"; supplier: string; days: number }
  | { do: "missed"; productId: string | null; item: string }
  | { do: "shelf_many"; list: { productId: string; item: string; pieces: number }[] }
  | { do: "count_round"; list: { productId: string; item: string; expected: number }[] }
  | { do: "walk"; stops: Stop[] }
  | { do: "run"; job: JobId; supplier: string | null }
  | { do: "many"; calls: Call[] }
  | { do: "open"; panel: Panel | "delivery" | "dashboard" };

export interface Found { tool: Tool; say: Line; facts: unknown; sources: Source[]; panel: Panel | null; lit: string | null; action: Action | null; look?: Look | null }
export interface Reply { say: Line; sources: Source[]; panel: Panel | null; lit: string | null; action: Action | null; trail: Tool[]; grounded: boolean; look?: Look | null }

const PANELS = ["sales", "khata", "stock", "dues", "orders", "customers", "cash", "profit", "expiry", "requests", "report", "jobs", "helper", "call"] as const;
/** Every place that can be opened by saying its name. "forecast" is a walk over several of them. */
export const PLACES = ["forecast", "aage/do", "aage/events", "aage/money", "aage/goods", "aage/people", "aage/papers", "dashboard", "bahi/dena", "bahi/maal", "bahi/supplier", "bahi/grahak", "dukaan", "shuru", "aaj", ...PANELS.map((p) => `aaj/${p}` as const)] as const;
export type Spot = (typeof PLACES)[number];
