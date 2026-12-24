import { change, getBook, incoming, setFinished } from "@/lib/shop/book";
import { addExpiry, removeExpiry } from "@/lib/shop/expiry";
import { addCredit, addSale, setShelf, undo } from "@/lib/shop/till";
import { setPrice } from "@/lib/shop/profit";
import type { Action } from "./types";

export type Write = Exclude<Action, { do: "open" } | { do: "run" } | { do: "many" }>;

/** Writes one confirmed action. Returns how to take it back, or null when the phone refused to store it. */
export function perform(action: Write): (() => boolean) | null {
  const { shelf, finished, prices, gaps } = getBook();
  const back = () => change((b) => ({ ...b, shelf, finished, gaps }));
  switch (action.do) {
    case "sell": { const id = addSale(action.lines.map(({ productId, item, pieces, price }) => ({ productId, item, pieces, price })), action.pay, action.customer); return id ? () => undo(id) : null; }
    case "credit": { const id = addCredit(action.customer, action.amount); return id ? () => undo(id) : null; }
    case "note_expiry": { const id = addExpiry(action.productId, action.date, action.pieces); return id ? () => removeExpiry(id) : null; }
    case "set_price": return setPrice(action.productId, action.price) ? () => change((b) => ({ ...b, prices })) : null;
    case "shelf_count": return setShelf(action.productId, action.pieces) ? back : null;
    case "finished": {
      const row = incoming(getBook()).find((i) => i.productId === action.productId);
      if (row && !setFinished(row, true)) return null;
      return setShelf(action.productId, 0, true) ? back : null;
    }
  }
}
