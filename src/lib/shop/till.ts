import { normalise } from "@/lib/engine/match";
import type { Product } from "@/lib/engine/types";
import { catalogue, change, type Book, type Credit, type Pay, type Sale, type SaleLine } from "./book";

const paise = (n: number) => Math.round(n * 100);
/** The calendar day in India. */
export const dayOf = (at: string | Date) => new Date(new Date(at).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
export const saleTotal = (s: { lines: SaleLine[] }) => s.lines.reduce((n, l) => n + paise(l.price) * l.pieces, 0) / 100;

export interface Stock { productId: string; item: string; pieces: number; countedAt: string }
/** Last shelf count, plus arrivals since, minus sales recorded since. Unrecorded sales are not in it. */
export function stock(book: Book, products: Product[]): Stock[] {
  return (book.shelf ?? []).flatMap((s) => {
    const p = products.find((x) => x.id === s.productId);
    if (!p) return [];
    const came = book.deliveries.filter((d) => d.at > s.at).flatMap((d) => d.items).filter((i) => i.productId === p.id).reduce((n, i) => n + i.pieces, 0);
    const sold = (book.sales ?? []).filter((x) => x.at > s.at).flatMap((x) => x.lines).filter((l) => l.productId === p.id).reduce((n, l) => n + l.pieces, 0);
    return [{ productId: p.id, item: p.name, pieces: Math.max(0, s.pieces + came - sold), countedAt: s.at }];
  });
}

export interface Day { total: number; cash: number; upi: number; khata: number; sales: number; repaid: number; expectedCash: number }
export function today(book: Book, day: string): Day {
  const sales = (book.sales ?? []).filter((s) => dayOf(s.at) === day);
  const sum = (pay: Pay) => sales.filter((s) => s.pay === pay).reduce((n, s) => n + paise(saleTotal(s)), 0);
  const [cash, upi, khata] = [sum("cash"), sum("upi"), sum("khata")];
  // A repayment is counted as cash; the shop can correct it when the drawer is counted.
  const repaid = (book.credits ?? []).filter((c) => c.amount < 0 && dayOf(c.at) === day).reduce((n, c) => n - paise(c.amount), 0);
  return { total: (cash + upi + khata) / 100, cash: cash / 100, upi: upi / 100, khata: khata / 100, sales: sales.length, repaid: repaid / 100, expectedCash: (cash + repaid) / 100 };
}

export interface Account { customer: string; amount: number; since: string; entries: Credit[] }
export function accounts(book: Book): Account[] {
  const list: Account[] = [];
  for (const c of [...(book.credits ?? [])].sort((a, b) => a.at.localeCompare(b.at))) {
    const row = list.find((r) => normalise(r.customer) === normalise(c.customer));
    // Once everything was paid back, new credit starts from its own date.
    if (row) { if (row.amount === 0) row.since = c.at; row.amount = (paise(row.amount) + paise(c.amount)) / 100; row.entries.push(c); }
    else list.push({ customer: c.customer, amount: c.amount, since: c.at, entries: [c] });
  }
  return list.filter((r) => r.amount !== 0).sort((a, b) => b.amount - a.amount);
}

export function addSale(lines: SaleLine[], pay: Pay, customer: string | null): string | null {
  const id = crypto.randomUUID();
  const at = new Date().toISOString();
  const sale: Sale = { id, at, lines, pay, customer };
  const ok = change((b) => ({ ...b, sales: [sale, ...(b.sales ?? [])], credits: pay === "khata" && customer ? [...(b.credits ?? []), { id: `${id}-k`, at, customer, amount: saleTotal(sale), saleId: id }] : b.credits }));
  return ok ? id : null;
}
export function addCredit(customer: string, amount: number): string | null {
  const id = crypto.randomUUID();
  return change((b) => ({ ...b, credits: [...(b.credits ?? []), { id, at: new Date().toISOString(), customer, amount, saleId: null }] })) ? id : null;
}
/** Takes back one sale or one credit entry, with anything it created. */
export const undo = (id: string) => change((b) => ({ ...b, sales: (b.sales ?? []).filter((s) => s.id !== id), credits: (b.credits ?? []).filter((c) => c.id !== id && c.saleId !== id) }));
/** A count that differs from the book is kept as a gap, so missing goods can be seen later. */
export const setShelf = (productId: string, pieces: number, wasFinished = false) => change((b) => ({ ...b, gaps: gapFrom(b, productId, pieces, wasFinished), shelf: [...(b.shelf ?? []).filter((s) => s.productId !== productId), { productId, pieces, at: new Date().toISOString() }] }));
function gapFrom(b: Book, productId: string, counted: number, wasFinished: boolean) {
  const before = stock(b, catalogue(b)).find((s) => s.productId === productId);
  return wasFinished || !before || before.pieces === counted ? b.gaps : [...(b.gaps ?? []), { at: new Date().toISOString(), productId, expected: before.pieces, counted }].slice(-300);
}
export const closeCash = (expected: number, counted: number) => change((b) => ({ ...b, cash: [{ id: crypto.randomUUID(), at: new Date().toISOString(), expected, counted }, ...(b.cash ?? [])] }));
