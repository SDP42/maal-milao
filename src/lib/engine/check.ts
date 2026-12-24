import { matchProduct, normalise } from "./match";
import type { Bill, BillLine, CheckResult, CountLine, Finding, MatchedLine, PastRate, Product, Unit } from "./types";

const paise = (n: number) => Math.round(n * 100);
const rupees = (p: number) => p / 100;

interface Side { quantity: number | null; ask: "ask_unit" | "ask_quantity" | null }

function toPieces(quantity: number | null, unit: Unit, product: Product | null): Side {
  if (quantity === null) return { quantity: null, ask: "ask_quantity" };
  if (unit !== "case") return { quantity, ask: null };
  if (product?.packSize) return { quantity: quantity * product.packSize, ask: null };
  return { quantity: null, ask: "ask_unit" };
}

interface Group { product: Product | null; item: string; counts: CountLine[]; bills: BillLine[] }

/**
 * Compares the spoken count, the bill and earlier rates.
 * All sums are done here in whole paise. No model output is trusted for a total.
 */
export function checkDelivery(counts: CountLine[], bill: Bill, products: Product[], history: PastRate[]): CheckResult {
  const groups = new Map<string, Group>();
  const findings: Finding[] = [];

  const groupFor = (text: string): Group => {
    const match = matchProduct(text, products);
    const key = match.product?.id ?? `?${text.toLowerCase().trim()}`;
    if (!groups.has(key)) groups.set(key, { product: match.product, item: match.product?.name ?? text, counts: [], bills: [] });
    if (!match.product && match.choices.length) {
      findings.push({ kind: "ask_item", productId: null, item: text, rupees: null, evidence: { choices: match.choices.map((c) => c.name).join(" / ") } });
    }
    return groups.get(key)!;
  };
  for (const line of bill.lines) groupFor(line.text).bills.push(line);
  for (const line of counts) groupFor(line.spoken).counts.push(line);

  // An item the shop has never listed: "Maggi" is the bill's only "MAGGI 70G". Two sizes on the bill stay a question.
  const asked = new Set(findings.map((f) => f.item));
  const printed = [...groups].filter(([, g]) => !g.product && g.bills.length && !g.counts.length && !asked.has(g.item))
    .map(([id, g]): Product => ({ id, name: g.item, aliases: [], color: "#888888", shape: "box" }));
  const claims = new Map<string, string[]>();
  for (const [key, g] of groups) {
    if (g.product || g.bills.length || asked.has(g.item)) continue;
    const twin = matchProduct(g.item, printed).product;
    if (twin) claims.set(twin.id, [...(claims.get(twin.id) ?? []), key]);
  }
  for (const [bill, [key, more]] of claims) {
    if (more) continue;
    groups.get(bill)!.counts.push(...groups.get(key)!.counts);
    groups.delete(key);
  }

  const lines: MatchedLine[] = [];
  let payable = 0;
  let open = findings.length > 0;

  for (const { product, item, counts: spoken, bills } of groups.values()) {
    const add = (kind: Finding["kind"], amount: number | null, evidence: Finding["evidence"]) =>
      findings.push({ kind, productId: product?.id ?? null, item, rupees: amount, evidence });

    const sum = (sides: Side[]): Side => sides.reduce<Side>(
      (acc, s) => ({ quantity: acc.quantity === null || s.quantity === null ? null : acc.quantity + s.quantity, ask: acc.ask ?? s.ask }),
      { quantity: 0, ask: null },
    );
    const counted = spoken.length ? sum(spoken.map((l) => toPieces(l.quantity, l.unit, product))) : null;
    const paid = bills.length ? sum(bills.map((l) => toPieces(l.quantity, l.unit, product))) : null;
    const free = bills.reduce((n, l) => n + (l.free ?? 0), 0);

    // The rate is per printed unit. Convert it to one piece when the bill is in cases.
    const first = bills[0];
    let rate = first?.rate ?? null;
    if (rate !== null && first.unit === "case") rate = product?.packSize ? rate / product.packSize : null;
    if (bills.some((l) => l.rate !== first.rate)) rate = null;

    const last = product
      ? history.filter((h) => h.productId === product.id && (!bill.number || h.billNumber !== bill.number) && (!bill.supplier || h.told || normalise(h.supplier) === normalise(bill.supplier)))
          .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
      : null;

    let state: MatchedLine["state"] = "ok";
    const expected = paid?.quantity == null ? null : paid.quantity + free;

    if (!bills.length) {
      state = "extra";
      add("not_on_bill", null, { counted: counted?.quantity ?? null });
    } else if (!counted) {
      state = "ask";
      open = true;
      add("not_counted", null, { billed: expected });
    } else if (counted.ask || paid?.ask) {
      state = "ask";
      open = true;
      add((counted.ask ?? paid?.ask)!, null, { counted: counted.quantity, billed: expected });
    } else {
      const difference = expected! - counted.quantity!;
      if (difference > 0) {
        state = "short";
        // Missing free pieces cost nothing on this bill, so only paid pieces have a rupee value.
        const paidMissing = Math.max(0, paid!.quantity! - counted.quantity!);
        const amount = rate === null ? null : rupees(paidMissing * paise(rate));
        add("short", amount, { counted: counted.quantity, billed: paid!.quantity, free, missing: difference, rate });
        if (rate === null && paidMissing) open = true;
        payable -= rate === null ? 0 : paidMissing * paise(rate);
      } else if (difference < 0) {
        state = "extra";
        add("extra", null, { counted: counted.quantity, billed: expected, more: -difference });
      }
    }

    if (bills.length && rate === null) {
      open = true;
      add("ask_rate", null, { billed: expected });
    }
    if (rate !== null && last && paise(rate) > paise(last.rate)) {
      if (state === "ok") state = "rate_up";
      const pieces = Math.min(counted?.quantity ?? expected ?? 0, paid?.quantity ?? 0);
      add("rate_up", rupees((paise(rate) - paise(last.rate)) * pieces), {
        rate, lastRate: last.rate, lastDate: last.date, lastBill: last.billNumber, pieces,
      });
    }

    for (const line of bills) {
      if (line.quantity === null || line.rate === null) continue;
      const own = Math.round(line.quantity * paise(line.rate));
      payable += own;
      if (line.amount !== null && Math.abs(own - paise(line.amount)) > 100) {
        add("line_sum", rupees(paise(line.amount) - own), { printed: line.amount, worked: rupees(own) });
      }
    }
    lines.push({ product, item, counted: counted?.quantity ?? null, billed: expected, rate, lastRate: last, state });
  }

  if (bill.total !== null && bill.lines.every((l) => l.amount !== null)) {
    const added = bill.lines.reduce((n, l) => n + paise(l.amount!), 0);
    // Up to one rupee is ordinary rounding on a printed bill.
    if (Math.abs(added - paise(bill.total)) > 100) {
      open = true;
      findings.push({ kind: "bill_sum", productId: null, item: "Total", rupees: rupees(paise(bill.total) - added), evidence: { printed: bill.total, worked: rupees(added) } });
    }
  }
  return { lines, findings, billTotal: bill.total, payable: open ? null : rupees(payable) };
}
