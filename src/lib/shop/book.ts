import type { Bill, CheckResult } from "@/lib/engine/types";

export interface Saved { id: string; at: string; supplier: string; billNumber: string | null; billTotal: number | null; agreed: number; missing: number }

const KEY = "maal-milao-book";

export function readBook(): Saved[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}

export function saveDelivery(bill: Bill, result: CheckResult, agreed: number): boolean {
  const entry: Saved = {
    id: crypto.randomUUID(), at: new Date().toISOString(), supplier: bill.supplier ?? "Supplier", billNumber: bill.number,
    billTotal: bill.total, agreed, missing: result.findings.reduce((n, f) => n + (f.kind === "short" ? Number(f.evidence.missing) : 0), 0),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify([entry, ...readBook()].slice(0, 100)));
    return true;
  } catch { return false; }
}
