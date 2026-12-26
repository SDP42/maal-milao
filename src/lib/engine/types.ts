/** "sack" is one full bag. "kg" and "litre" are for loose goods. */
export type Unit = "piece" | "case" | "sack" | "kg" | "litre" | "unknown";
/** What a compared amount is counted in. */
export type Measure = "piece" | "kg" | "litre";

export interface Product {
  id: string;
  name: string;
  /** Names people say or suppliers print, in any script. */
  aliases: string[];
  /** Pieces in one case or box, when the shop has told us. */
  packSize?: number;
  /** What the shop sells one piece for. */
  price?: number;
  /** Used only to draw the pack in the 3D counter. */
  color: string;
  shape: "box" | "pouch" | "bottle";
}

export interface CountLine {
  spoken: string;
  quantity: number | null;
  unit: Unit;
}

export interface BillLine {
  text: string;
  quantity: number | null;
  unit: Unit;
  rate: number | null;
  amount: number | null;
  /** Free pieces promised on the bill, for example "10+1". */
  free?: number | null;
}

export interface Bill {
  supplier: string | null;
  number: string | null;
  date: string | null;
  lines: BillLine[];
  total: number | null;
  /** Days allowed to pay, only when printed on the bill. */
  creditDays?: number | null;
  /** GST printed below the lines, in percent, once it has been worked out. */
  tax?: number;
  /** A gap between the lines and the printed total that the owner has looked at and accepted. Below zero for a discount. */
  extra?: number;
}

export interface PastRate {
  /** Told by the owner at setup, so it counts for any supplier. */
  told?: boolean;
  productId: string;
  supplier: string;
  rate: number;
  /** Left out for pieces. A rate for a kilo is never compared with a rate for a packet. */
  unit?: Measure;
  date: string;
  billNumber: string;
}

/** What a supplier said before the goods came, as the owner wrote it down. It is a note, not proof. */
export interface Agreed {
  supplier: string;
  productId: string | null;
  item: string;
  /** For one piece, or for one kilo or litre of loose goods. */
  rate: number | null;
  /** Left out for pieces. */
  unit?: Measure;
  /** "10 par 1 free" is buy 10, free 1. */
  buy: number | null;
  free: number | null;
  ordered: number | null;
  /** When it was said. */
  at: string;
}

export type FindingKind =
  | "short"
  /** The bill's rate is above the one the supplier agreed to. */
  | "rate_deal"
  /** Free pieces were promised and did not come. */
  | "free_deal"
  /** More came, and was billed, than was ordered. */
  | "over_order"
  /** The owner hands goods back at the door: torn, or too near their date. */
  | "hand_back"
  /** Something this supplier still owed from before, taken off this bill. */
  | "old_claim"
  | "extra"
  | "not_on_bill"
  | "not_counted"
  | "rate_up"
  | "line_sum"
  | "bill_sum"
  | "ask_quantity"
  | "ask_unit"
  | "ask_item"
  | "ask_rate";

export interface Finding {
  kind: FindingKind;
  productId: string | null;
  item: string;
  /** Rupees involved. Null when it cannot be worked out. */
  rupees: number | null;
  /** The numbers behind this finding, so every claim can be opened. */
  evidence: Record<string, string | number | null>;
}

export interface MatchedLine {
  product: Product | null;
  item: string;
  counted: number | null;
  billed: number | null;
  unit: Measure;
  rate: number | null;
  lastRate: PastRate | null;
  /** The rate the supplier agreed to, when one was written down. */
  agreed: number | null;
  /** What the owner called it, when the bill has another name: "cheeni" for SUGAR M-30. */
  said?: string;
  /** Pieces that came and are handed back before paying. */
  back?: number;
  state: "ok" | "short" | "extra" | "ask" | "rate_up";
}

export interface CheckResult {
  lines: MatchedLine[];
  findings: Finding[];
  /** Added below the lines: GST, freight, or a discount below zero. */
  added: { percent: number | null; rupees: number } | null;
  billTotal: number | null;
  /** Amount for the goods that came, at the bill's own rates. Null while a question is open. */
  payable: number | null;
  /** The same goods at the agreed rates. Null when the bill keeps to what was agreed. */
  agreed: number | null;
}
