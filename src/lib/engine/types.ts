export type Unit = "piece" | "case" | "unknown";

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
}

export interface PastRate {
  /** Told by the owner at setup, so it counts for any supplier. */
  told?: boolean;
  productId: string;
  supplier: string;
  rate: number;
  date: string;
  billNumber: string;
}

export type FindingKind =
  | "short"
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
  rate: number | null;
  lastRate: PastRate | null;
  state: "ok" | "short" | "extra" | "ask" | "rate_up";
}

export interface CheckResult {
  lines: MatchedLine[];
  findings: Finding[];
  billTotal: number | null;
  /** Amount for the goods that came. Null while a question is open. */
  payable: number | null;
}
