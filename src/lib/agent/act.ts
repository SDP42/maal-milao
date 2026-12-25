import { change, getBook, incoming, pay, setFinished, type Book } from "@/lib/shop/book";
import { addClaim, addPaper, confirmUpi, setClaimDays } from "@/lib/shop/care";
import { addDeal } from "@/lib/shop/deals";
import { addExpiry, removeExpiry } from "@/lib/shop/expiry";
import { addCredit, addSale, closeCash, setShelf, undo } from "@/lib/shop/till";
import { setPrice } from "@/lib/shop/profit";
import type { Action } from "./types";

export type Write = Exclude<Action, { do: "open" } | { do: "run" } | { do: "many" } | { do: "walk" } | { do: "count_round" }> | { /** Something only one tile can write. It returns how to take it back. */ do: "page"; run: () => (() => boolean) | null };

/** Writes one confirmed action. Returns how to take it back, or null when the phone refused to store it. */
export function perform(action: Write): (() => boolean) | null {
  const { shelf, finished, prices, gaps } = getBook();
  /** Puts back only the part of the book this action touched. */
  const restore = <K extends keyof Book>(key: K) => { const old = getBook()[key]; return () => change((b) => ({ ...b, [key]: old })); };
  const back = () => change((b) => ({ ...b, shelf, finished, gaps }));
  switch (action.do) {
    case "page": return action.run();
    case "sell": { const id = addSale(action.lines.map(({ productId, item, pieces, price }) => ({ productId, item, pieces, price })), action.pay, action.customer); return id ? () => undo(id) : null; }
    case "credit": { const id = addCredit(action.customer, action.amount); return id ? () => undo(id) : null; }
    case "note_expiry": { const id = addExpiry(action.productId, action.date, action.pieces); return id ? () => removeExpiry(id) : null; }
    case "set_price": return setPrice(action.productId, action.price) ? () => change((b) => ({ ...b, prices })) : null;
    case "shelf_count": return setShelf(action.productId, action.pieces) ? back : null;
    case "cash_in_hand": { const undoIt = restore("plan"); return change((b) => ({ ...b, plan: { ...b.plan, cash: action.amount } })) ? undoIt : null; }
    case "drawer": { const undoIt = restore("cash"); return closeCash(action.expected, action.counted) ? undoIt : null; }
    case "paid_supplier": { const undoIt = restore("payments"); return getBook().deliveries.filter((d) => action.deliveries.includes(d.id)).every((d) => pay(d)) ? undoIt : null; }
    case "claim": { const undoIt = restore("claims"); const { supplier, productId, item, pieces, rupees, kind } = action; return addClaim({ supplier, productId, item, pieces, rupees, kind }) ? undoIt : null; }
    case "claim_days": { const undoIt = restore("claimDays"); return setClaimDays(action.supplier, action.days) ? undoIt : null; }
    case "upi_arrived": { const undoIt = restore("upiOk"); return confirmUpi(action.ids) ? undoIt : null; }
    case "deal": { const undoIt = restore("deals"); return addDeal(action.deal) ? undoIt : null; }
    case "paper": { const undoIt = restore("papers"); return addPaper(action.name, action.until) ? undoIt : null; }
    case "missed": { const undoIt = restore("missed"); return change((b) => ({ ...b, missed: [{ at: new Date().toISOString(), productId: action.productId, item: action.item }, ...(b.missed ?? [])].slice(0, 200) })) ? undoIt : null; }
    case "shelf_many": return action.list.every((x) => setShelf(x.productId, x.pieces)) ? back : null;
    case "order_given": { const undoIt = restore("closed"); return change((b) => ({ ...b, closed: [...(b.closed ?? []), action.id] })) ? undoIt : null; }
    case "finished": {
      const row = incoming(getBook()).find((i) => i.productId === action.productId);
      if (row && !setFinished(row, true)) return null;
      return setShelf(action.productId, 0, true) ? back : null;
    }
  }
}
