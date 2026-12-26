import { isLoose, round, SLACK, sizeIn, type Loose } from "./loose";
import { closeness, matchProduct, normalise } from "./match";
import type { Agreed, Bill, BillLine, CheckResult, CountLine, Finding, MatchedLine, Measure, PastRate, Product, Unit } from "./types";

const paise = (n: number) => Math.round(n * 100);
const rupees = (p: number) => p / 100;
/** GST rates that a kirana bill may add under its lines as one sum. */
const GST = [5, 12, 18, 28, 40];

interface Side { quantity: number | null; ask: "ask_unit" | "ask_quantity" | null }

function toPieces(quantity: number | null, unit: Unit, pack: number | undefined): Side {
  if (quantity === null) return { quantity: null, ask: "ask_quantity" };
  if (unit !== "case") return { quantity, ask: null };
  if (pack) return { quantity: quantity * pack, ask: null };
  return { quantity: null, ask: "ask_unit" };
}

/** "SUGAR 50 KG, 50, ₹42" prints the weight twice. Nothing in a grocery costs under ₹4 a kilo, so there the number is already the weight. */
const isWeight = (l: BillLine, size: number) => (l.rate === null ? size >= 10 && l.quantity === size : l.rate / size < 4);
const sizeFor = (name: string, product: Product | null) => sizeIn(name) ?? (product && sizeIn(product.name));

/** Kilos or litres. A sack weighs what its name says: two "SUGAR 50 KG" are 100 kilos. */
function toWeight(l: CountLine | BillLine, measure: Loose, product: Product | null, pack: number | undefined): Side {
  const bill = "text" in l ? l : null;
  if (l.quantity === null) return { quantity: null, ask: "ask_quantity" };
  if (isLoose(l.unit)) return l.unit === measure ? { quantity: l.quantity, ask: null } : { quantity: null, ask: "ask_unit" };
  const packed = l.unit === "case" || l.unit === "sack";
  const size = sizeFor(bill ? bill.text : (l as CountLine).spoken, product);
  if (size?.unit === measure && (bill ? !isWeight(bill, size.value) : packed)) return { quantity: round(l.quantity * size.value), ask: null };
  if (packed) return pack ? { quantity: round(l.quantity * pack), ask: null } : { quantity: null, ask: "ask_unit" };
  // "Cheeni 48" against "SUGAR, 50 KG" is already a weight.
  return { quantity: l.quantity, ask: null };
}

/** How one item is compared. "Atta 45 kilo" against ten packets of 5 kilos is nine packets, but 48 kilos of a 50 kilo sack stays a weight. */
function measureFor(counts: CountLine[], bills: BillLine[], product: Product | null): { measure: Measure; counts: CountLine[] } {
  const size = bills.length ? sizeFor(bills[0].text, product) : null;
  const weighed = !!size && bills.every((l) => !isLoose(l.unit) && isWeight(l, size.value));
  const loose = [...bills, ...counts].map((l) => l.unit).find(isLoose) ?? (weighed ? size!.unit : null);
  if (!loose) return { measure: "piece", counts };
  if (weighed || size?.unit !== loose || bills.some((l) => isLoose(l.unit))) return { measure: loose, counts };
  const packs = counts.map((l) => (l.unit === loose && l.quantity !== null ? { ...l, quantity: round(l.quantity / size.value), unit: "piece" as Unit } : l));
  if (!packs.every((l) => l.quantity === null || Number.isInteger(l.quantity))) return { measure: loose, counts };
  // "Surf 1 kilo" with no count is only the packet's name, so it is asked about.
  const named = counts.length === 1 && counts[0].quantity === size.value && size.value < 10 && (bills[0].quantity ?? 0) > 1;
  return { measure: "piece", counts: named ? [{ ...packs[0], quantity: null }] : packs };
}

/** What else the shop knows. `sizes` holds the answer to "how many in one box, how many kilos in one sack" for goods not on its list. */
/** Goods handed back at the door: how many in all, the date that is too near, and how many of them came torn or broken. */
export interface Back { pieces: number; date: string | null; torn?: number }
export interface Known { sizes?: Record<string, number | undefined>; /** What suppliers agreed to and have not billed yet. */ deals?: Agreed[]; /** Goods handed back at the door, by product id or by the name that was said. */ back?: Record<string, Back>; /** What the supplier owed from before, to take off this bill. */ owed?: Owed[] }
export interface Owed { id: string; productId: string | null; item: string; pieces: number; rupees: number }

/** Bills print "GUPTA AGENCY", owners say "Gupta". */
export const sameSupplier = (a: string, b: string) => normalise(a) === normalise(b) || closeness(a, b) >= 0.85;
/** Whether something agreed is about this line of the bill. */
export const isAbout = (d: Pick<Agreed, "productId" | "item">, product: Product | null, item: string) =>
  d.productId && product ? d.productId === product.id : !!matchProduct(d.item, [{ id: "one", name: item, aliases: product?.aliases ?? [], color: "", shape: "box" }]).product;

interface Group { product: Product | null; item: string; counts: CountLine[]; bills: BillLine[] }

/**
 * Compares the spoken count, the bill and earlier rates.
 * All sums are done here in whole paise. No model output is trusted for a total.
 */
export function checkDelivery(counts: CountLine[], bill: Bill, products: Product[], history: PastRate[], { sizes = {}, deals = [], back = {}, owed = [] }: Known = {}): CheckResult {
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
  /** How much dearer the bill is than what was agreed, in paise. */
  let over = 0;
  let open = findings.length > 0;

  for (const { product, item, counts: said, bills } of groups.values()) {
    const { measure, counts: spoken } = measureFor(said, bills, product);
    const pack = product?.packSize ?? sizes[item];
    const add = (kind: Finding["kind"], amount: number | null, evidence: Finding["evidence"]) =>
      findings.push({ kind, productId: product?.id ?? null, item, rupees: amount, evidence: measure === "piece" ? evidence : { ...evidence, unit: measure } });
    const amountOf = (l: CountLine | BillLine) => (measure === "piece" ? toPieces(l.quantity, l.unit, pack) : toWeight(l, measure, product, pack));

    const sum = (sides: Side[]): Side => sides.reduce<Side>(
      (acc, s) => ({ quantity: acc.quantity === null || s.quantity === null ? null : round(acc.quantity + s.quantity), ask: acc.ask ?? s.ask }),
      { quantity: 0, ask: null },
    );
    const counted = spoken.length ? sum(spoken.map(amountOf)) : null;
    const paid = bills.length ? sum(bills.map(amountOf)) : null;
    const free = bills.reduce((n, l) => n + (l.free ?? 0), 0);

    // The rate is per printed unit. Convert it to one piece when the bill is in cases, or to one kilo when it is in sacks.
    const first = bills[0];
    let rate = first?.rate ?? null;
    const each = first && measure !== "piece" ? toWeight({ ...first, quantity: 1 }, measure, product, pack).quantity : null;
    if (rate !== null && measure !== "piece") rate = each ? rate / each : null;
    else if (rate !== null && first.unit === "case") rate = pack ? rate / pack : null;
    if (bills.some((l) => l.rate !== first.rate)) rate = null;
    const shown = rate === null ? null : rupees(paise(rate));

    const last = product
      ? history.filter((h) => h.productId === product.id && (h.unit ?? "piece") === measure && (!bill.number || h.billNumber !== bill.number) && (!bill.supplier || h.told || normalise(h.supplier) === normalise(bill.supplier)))
          .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
      : null;

    const deal = bill.supplier && bills.length ? deals.find((d) => sameSupplier(d.supplier, bill.supplier!) && isAbout(d, product, item)) ?? null : null;
    const sameMeasure = !!deal && (deal.unit ?? "piece") === measure;
    const told = deal && { supplier: deal.supplier, date: deal.at.slice(0, 10) };

    let state: MatchedLine["state"] = "ok";
    const expected = paid?.quantity == null ? null : round(paid.quantity + free);
    const slack = measure === "piece" ? 0 : SLACK;
    // Free pieces that were promised by mouth and are not printed on the bill.
    const promised = sameMeasure && deal!.buy && deal!.free && paid?.quantity != null ? Math.floor(paid.quantity / deal!.buy) * deal!.free : 0;
    const unprinted = Math.max(0, promised - free);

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
      const difference = round(expected! - counted.quantity!);
      if (difference > slack) {
        state = "short";
        // Missing free pieces cost nothing on this bill, so only paid pieces have a rupee value.
        const paidMissing = round(Math.max(0, paid!.quantity! - counted.quantity!));
        const lost = rate === null ? 0 : Math.round(paidMissing * rate * 100);
        const amount = rate === null ? null : rupees(lost);
        add("short", amount, { counted: counted.quantity, billed: paid!.quantity, free, missing: difference, rate: shown });
        if (rate === null && paidMissing) open = true;
        payable -= lost;
      }
      // What came above the bill is first taken as the promised free pieces.
      const above = Math.max(0, -difference);
      const gift = Math.min(above, unprinted);
      if (round(above - gift) > slack) {
        state = "extra";
        add("extra", null, { counted: counted.quantity, billed: expected, more: round(above - gift) });
      }
      if (unprinted > gift) {
        if (state === "ok") state = "short";
        add("free_deal", rate === null ? null : rupees(Math.round((unprinted - gift) * rate * 100)), { ...told, buy: deal!.buy, free: deal!.free, promised, missing: round(unprinted - gift) });
      }
      const came = Math.min(counted.quantity!, paid!.quantity!);
      if (sameMeasure && deal!.ordered && round(came - deal!.ordered) > slack) {
        add("over_order", rate === null ? null : rupees(Math.round((came - deal!.ordered) * rate * 100)), { ...told, ordered: deal!.ordered, billed: paid!.quantity, more: round(came - deal!.ordered) });
      }
    }

    if (bills.length && rate === null) {
      open = true;
      add("ask_rate", null, { billed: expected });
    }
    const refused = back[product?.id ?? item] ?? said.map((l) => back[l.spoken]).find(Boolean);
    const returned = refused ? Math.min(refused.pieces, counted?.quantity ?? 0) : 0;
    const taken = Math.min(counted?.quantity ?? expected ?? 0, paid?.quantity ?? 0);
    /** Pieces that stay in the shop and are paid for. */
    const pieces = round(Math.max(0, taken - returned));
    if (returned) {
      const off = rate === null ? null : Math.round((taken - pieces) * rate * 100);
      add("hand_back", off === null ? null : rupees(off), { pieces: returned, date: refused.date, torn: Math.min(refused.torn ?? 0, returned) });
      payable -= off ?? 0;
    }
    const wanted = sameMeasure ? deal!.rate : null;
    if (rate !== null && wanted !== null) {
      // A rise the owner agreed to raises no alarm. Anything above it does.
      if (paise(rate) > paise(wanted) && pieces) {
        if (state === "ok") state = "rate_up";
        const dearer = Math.round((rate - wanted) * pieces * 100);
        over += dearer;
        add("rate_deal", rupees(dearer), { ...told, rate: shown, agreed: wanted, fair: rupees(Math.round((wanted * first.rate! * 100) / rate)), pieces });
      }
    } else if (rate !== null && last && pieces && paise(rate) > paise(last.rate)) {
      if (state === "ok") state = "rate_up";
      add("rate_up", rupees(Math.round((paise(rate) - paise(last.rate)) * pieces)), {
        rate: shown, lastRate: last.rate, lastDate: last.date, lastBill: last.billNumber, pieces,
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
    lines.push({ product, item, counted: counted?.quantity ?? null, billed: expected, unit: measure, rate: shown, lastRate: last, agreed: wanted, ...(!product && said.length && bills.length && said[0].spoken !== item ? { said: said[0].spoken } : {}), ...(returned ? { back: returned } : {}), state });
  }

  // GST or a discount below the lines. It applies to what came, so it is worked out before anything owed is taken off.
  const whole = bill.lines.every((l) => l.amount !== null) ? bill.lines.reduce((n, l) => n + paise(l.amount!), 0) : null;
  // Up to one rupee is ordinary rounding on a printed bill.
  const gap = bill.total !== null && whole !== null && Math.abs(whole - paise(bill.total)) > 100 ? paise(bill.total) - whole : 0;
  const percent = bill.tax ?? (gap > 0 && bill.extra === undefined ? GST.find((g) => Math.abs(Math.round((whole! * g) / 100) - gap) <= 100) : undefined);
  let extra: CheckResult["added"] = null;
  if (percent !== undefined) {
    extra = { percent, rupees: rupees(Math.round((payable * percent) / 100)) };
    payable = Math.round((payable * (100 + percent)) / 100);
    over = Math.round((over * (100 + percent)) / 100);
  } else if (bill.extra !== undefined) {
    extra = { percent: null, rupees: bill.extra };
    payable += paise(bill.extra);
  } else if (gap) {
    open = true;
    findings.push({ kind: "bill_sum", productId: null, item: "Total", rupees: rupees(gap), evidence: { printed: bill.total, worked: rupees(whole!) } });
  }

  for (const o of owed) {
    // A bill never goes below zero. What does not fit stays owed.
    if (paise(o.rupees) > payable - over) continue;
    payable -= paise(o.rupees);
    findings.push({ kind: "old_claim", productId: o.productId, item: o.item, rupees: o.rupees, evidence: { id: o.id, pieces: o.pieces } });
  }

  return { lines, findings, added: extra, billTotal: bill.total, payable: open ? null : rupees(payable), agreed: open || !over ? null : rupees(payable - over) };
}
