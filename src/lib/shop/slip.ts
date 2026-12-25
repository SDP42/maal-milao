import type { Bill, CheckResult, Measure } from "@/lib/engine/types";
import { isLang, type LangId } from "@/lib/i18n/langs";
import type { Line } from "@/lib/speech/lines";

export interface Slip { supplier: string; bill: string; date: string | null; total: number | null; payable: number; line: Line | null; /** The supplier's language, when the owner chose one. */ lang?: LangId; rows: { item: string; billed: number | null; counted: number | null; rate: number | null; unit?: Measure; /** Handed back at the door. */ back?: number }[]; /** Still owed from before, taken off this bill. */ old?: { item: string; pieces: number; rupees: number }[] }

const oldOf = (result: CheckResult): Pick<Slip, "old"> => {
  const old = result.findings.filter((f) => f.kind === "old_claim").map((f) => ({ item: f.item, pieces: Number(f.evidence.pieces), rupees: f.rupees ?? 0 }));
  return old.length ? { old } : {};
};
export const makeSlip = (bill: Bill, result: CheckResult, line: Line | null, lang?: LangId | null): Slip => ({
  supplier: bill.supplier ?? "Supplier", bill: bill.number ?? "", date: bill.date, total: result.billTotal, payable: result.payable ?? 0, line,
  rows: result.lines.filter((l) => l.state !== "ok" || l.back).map((l) => ({ item: l.item, billed: l.billed, counted: l.counted, rate: l.rate, ...(l.unit === "piece" ? {} : { unit: l.unit }), ...(l.back ? { back: l.back } : {}) })),
  ...oldOf(result), ...(lang ? { lang } : {}),
});

/** The slip travels inside the link after "#", so our server never receives it. */
export function packSlip(slip: Slip): string {
  const bytes = new TextEncoder().encode(JSON.stringify(slip));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const isNumber = (n: unknown) => n === null || (typeof n === "number" && Number.isFinite(n));
export function openSlip(text: string): Slip | null {
  if (!text || text.length > 8000) return null;
  try {
    const s = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)))) as Slip;
    const good = typeof s.supplier === "string" && typeof s.bill === "string" && typeof s.payable === "number" && isNumber(s.total) && Array.isArray(s.rows)
      && s.rows.every((r) => typeof r.item === "string" && isNumber(r.billed) && isNumber(r.counted) && isNumber(r.rate) && [undefined, "kg", "litre"].includes(r.unit) && (r.back === undefined || (r.back !== null && isNumber(r.back))))
      && (s.lang === undefined || isLang(s.lang)) && (s.old === undefined || (Array.isArray(s.old) && s.old.every((o) => typeof o.item === "string" && Number.isFinite(o.pieces) && Number.isFinite(o.rupees)))) && (s.line === null || (typeof s.line?.hi === "string" && typeof s.line.show === "string"));
    return good ? s : null;
  } catch { return null; }
}
