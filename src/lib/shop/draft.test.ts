import { beforeEach, describe, expect, it } from "vitest";
import { checking, FRESH_MS, keepDraft, leaveDraft, readDraft } from "./draft";
import { SAMPLE_BILL } from "./sample";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
});
const NOW = Date.parse("2026-12-24T05:00:00Z");
const half = { counts: [{ spoken: "surf", quantity: 18, unit: "piece" as const }], countDone: true, bill: SAMPLE_BILL, proof: null, packs: {}, from: null, fixed: {} };

describe("a half-done delivery", () => {
  it("comes back after the browser restarts", () => {
    keepDraft(half, NOW);
    expect(checking()).toBe(true);
    leaveDraft();
    expect(checking()).toBe(false);
    expect(readDraft(NOW + 60_000)).toMatchObject(half);
  });
  it("is dropped when it is old, finished or unreadable", () => {
    keepDraft(half, NOW);
    expect(readDraft(NOW + FRESH_MS)).toBeNull();
    keepDraft(null);
    expect([readDraft(NOW), checking()]).toEqual([null, false]);
    store.set("maal-milao-delivery-v1", "{broken");
    expect(readDraft(NOW)).toBeNull();
  });
  it("never opens in the other shop", () => {
    keepDraft(half, NOW);
    store.set("maal-milao-own-v1", "{}"); store.set("maal-milao-which", "own");
    expect(readDraft(NOW + 1000)).toBeNull();
  });
});
