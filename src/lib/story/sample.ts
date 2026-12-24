import { checkDelivery } from "@/lib/engine/check";
import { pastRates, SAMPLE_BOOK } from "@/lib/shop/book";
import { PRODUCTS, SAMPLE_BILL } from "@/lib/shop/sample";
import { makeSlip, packSlip } from "@/lib/shop/slip";
import { politeLine } from "@/lib/speech/lines";

/** What really arrived in the story: two Surf short. */
export const ARRIVED = [18, 40, 24];
/** The story's figures come from the same check the shop screen uses. */
export const sampleCheck = () => checkDelivery(SAMPLE_BILL.lines.map((l, i) => ({ spoken: l.text, quantity: ARRIVED[i], unit: "piece" })), SAMPLE_BILL, PRODUCTS, pastRates(SAMPLE_BOOK));
export const sampleSlip = () => { const r = sampleCheck(); return packSlip(makeSlip(SAMPLE_BILL, r, politeLine(r, PRODUCTS))); };
