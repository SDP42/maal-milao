import { beforeEach, expect, it, vi } from "vitest";
import { addFeedback, listFeedback } from "@/lib/server/feedback";
import { addPost, listPosts } from "@/lib/server/inbox";
import { shopCode } from "@/lib/shop/feedback";
import { DELETE } from "./route";

beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", ""); vi.stubEnv("SUPABASE_SECRET_KEY", ""); });
const mine = "a".repeat(72), other = "b".repeat(72);
const ask = (key?: string) => DELETE(new Request("http://x/api/inbox", { method: "DELETE", headers: key ? { "x-shop-key": key } : {} }));

it("erases one shop's messages and leaves the others", async () => {
  for (const key of [mine, other]) {
    await addFeedback(await shopCode(key), { text: "packet phata tha", kind: "damaged", item: null } as never);
    await addPost(await shopCode(key, "count"), { name: "Raju" });
  }
  expect((await ask()).status).toBe(401);
  expect((await ask(mine)).status).toBe(200);
  expect(await listFeedback(await shopCode(mine))).toEqual([]);
  expect(await listPosts(await shopCode(mine, "count"))).toEqual([]);
  expect(await listFeedback(await shopCode(other))).toHaveLength(1);
  expect(await listPosts(await shopCode(other, "count"))).toHaveLength(1);
});
