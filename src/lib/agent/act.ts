import { change, getBook, incoming, setFinished } from "@/lib/shop/book";
import { addExpiry, removeExpiry } from "@/lib/shop/expiry";
import { addCredit, addSale, setShelf, undo } from "@/lib/shop/till";
import type { Action } from "./types";

/** Writes one confirmed action. Returns how to take it back, or null when the phone refused to store it. */
export function perform(action: Exclude<Action, { do: "open" }>): (() => boolean) | null {
  const { shelf, finished } = getBook();
  const back = () => change((b) => ({ ...b, shelf, finished }));
  switch (action.do) {
    case "sell": { const id = addSale(action.lines.map(({ productId, item, pieces, price }) => ({ productId, item, pieces, price })), action.pay, action.customer); return id ? () => undo(id) : null; }
    case "credit": { const id = addCredit(action.customer, action.amount); return id ? () => undo(id) : null; }
    case "note_expiry": { const id = addExpiry(action.productId, action.date, action.pieces); return id ? () => removeExpiry(id) : null; }
    case "shelf_count": return setShelf(action.productId, action.pieces) ? back : null;
    case "finished": {
      const row = incoming(getBook()).find((i) => i.productId === action.productId);
      if (row && !setFinished(row, true)) return null;
      return setShelf(action.productId, 0) ? back : null;
    }
  }
}
