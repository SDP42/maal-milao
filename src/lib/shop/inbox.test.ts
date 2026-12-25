import { describe, expect, it } from "vitest";
import { CustomerOrder, wantsIn, wantText } from "./inbox";
import { PRODUCTS } from "./sample";

describe("what a customer asks for", () => {
  const ask = (text: string) => wantsIn(text, PRODUCTS).map(wantText);
  it("keeps weights, boxes and pieces apart", () => {
    expect(ask("do Maggi, ek Surf")).toEqual(["Maggi 70g 2", "Surf 1kg 1"]);
    expect(ask("aadha kilo cheeni")).toEqual(["cheeni 0.5 kilo"]);
    // This shop has said that a Maggi box holds 48. Nobody has said how many biscuits are in a box of rusk.
    expect(ask("ek box Maggi")).toEqual(["Maggi 70g 48"]);
    expect(ask("ek box rusk")).toEqual(["rusk 1 box"]);
    // The shop keeps salt in 1 kilo packets.
    expect(ask("do kilo Tata namak")).toEqual(["Tata Salt 1kg 2"]);
    expect(ask("Maggi")).toEqual(["Maggi 70g 1"]);
  });
  it("is accepted by the shop's inbox", () => {
    for (const text of ["do Maggi, ek Surf", "aadha kilo cheeni, ek box rusk"]) expect(CustomerOrder.safeParse({ name: "Ramesh", lines: wantsIn(text, PRODUCTS) }).success, text).toBe(true);
    expect(CustomerOrder.safeParse({ name: "Ramesh", lines: [{ item: "cheeni", pieces: 1, amount: -2, unit: "kg" }] }).success).toBe(false);
  });
});
