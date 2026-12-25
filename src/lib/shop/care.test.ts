import { beforeEach, describe, expect, it } from "vitest";
import { runTool, type Shop } from "@/lib/agent/tools";
import { perform, type Write } from "@/lib/agent/act";
import { quickCall } from "@/lib/agent/run";
import { advise } from "./advice";
import { change, DEMO_BOOK, getBook } from "./book";
import { addClaim, claimDays, closing, lastDay, openClaims, owedBy, setClaimDays, setClaims } from "./care";
import { PRODUCTS } from "./sample";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
  change(() => DEMO_BOOK);
});
const shop = (day: string): Shop => ({ book: getBook(), feedback: [], products: PRODUCTS, model: null, now: new Date(`${day}T06:00:00Z`), waiting: 0 });
const torn = { supplier: "Gupta Agency", productId: "surf", item: "Surf 1kg", pieces: 2, rupees: 240, kind: "damage" as const };

describe("what a supplier still owes", () => {
  it("knows the last day to tell him only when the owner has said his rule", () => {
    addClaim(torn);
    const [c] = openClaims(getBook());
    // Surf last came with the bill of 10 December.
    expect(c.came).toBe("2026-12-10");
    expect(lastDay(getBook(), c)).toBeNull();
    setClaimDays("Gupta Agency", 7);
    expect([claimDays(getBook(), "GUPTA AGENCY"), lastDay(getBook(), c)]).toEqual([7, "2026-12-17"]);
    setClaimDays("gupta agency", 3);
    expect(Object.keys(getBook().claimDays!)).toHaveLength(1);
  });
  it("puts the claim that is about to lapse on top, until the supplier is told", () => {
    addClaim(torn); setClaimDays("Gupta Agency", 7);
    expect(closing(shop("2026-12-16"))[0]).toMatchObject({ by: "2026-12-17", days: 1 });
    const says = (day: string) => advise(shop(day)).find((a) => a.id === "claim-last")?.say.show ?? null;
    expect(says("2026-12-16")).toBe("Gupta Agency ko 2 Surf 1kg ke baare mein aaj hi bataiye. Aakhri din 17 December hai.");
    expect(says("2026-12-12")).toBeNull();
    expect(says("2026-12-19")).toContain("tareekh nikal gayi");
    setClaims([openClaims(getBook())[0].id], "asked");
    expect(says("2026-12-16")).toBeNull();
  });
  it("offers it on the next bill from the same supplier, and drops the photo once settled", () => {
    addClaim({ ...torn, photo: "data:image/jpeg;base64,AAAA" }); addClaim({ ...torn, supplier: "Shree Traders" }); addClaim({ ...torn, rupees: null });
    expect(owedBy(getBook(), "GUPTA AGENCY")).toMatchObject([{ item: "Surf 1kg", pieces: 2, rupees: 240 }]);
    expect(owedBy(getBook(), null)).toEqual([]);
    setClaims([owedBy(getBook(), "Gupta Agency")[0].id], "got");
    expect(owedBy(getBook(), "Gupta Agency")).toEqual([]);
    expect(getBook().claims!.some((c) => c.photo)).toBe(false);
  });
  it("never hands a photo to the assistant", async () => {
    addClaim({ ...torn, photo: "data:image/jpeg;base64,AAAA" });
    const call = quickCall("claim kitne baaki hain", shop("2026-12-16"))!;
    expect(call.tool).toBe("claims");
    expect(JSON.stringify((await runTool(call, shop("2026-12-16"))).facts)).not.toContain("base64");
  });
  it("learns the supplier's rule by voice, and only after haan", async () => {
    for (const text of ["Gupta kharab maal 2 din mein leta hai", "Gupta Agency ko do din ke andar claim batana hai", "Gupta ko 2 din mein batana hota hai", "गुप्ता खराब माल दो दिन में लेता है", "गुप्ता को दो दिन में बताना होता है"]) {
      const call = quickCall(text, shop("2026-12-16"));
      expect(call, text).toMatchObject({ tool: "claim_days", supplier: "Gupta Agency", amount: 2 });
      const found = await runTool(call!, shop("2026-12-16"));
      expect(found.action).toEqual({ do: "claim_days", supplier: "Gupta Agency", days: 2 });
      expect(claimDays(getBook(), "Gupta Agency")).toBeNull();
    }
    const undo = perform({ do: "claim_days", supplier: "Gupta Agency", days: 2 } as Write);
    expect(claimDays(getBook(), "Gupta Agency")).toBe(2);
    undo!();
    expect(claimDays(getBook(), "Gupta Agency")).toBeNull();
  });
});
