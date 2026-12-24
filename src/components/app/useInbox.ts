"use client";

import { useEffect, useState } from "react";
import { shopCode, shopKey } from "@/lib/shop/feedback";
import type { Inbox } from "@/lib/shop/inbox";

/** Counts from helpers and answers from suppliers, checked every 10 seconds while the page is open. */
export function useInbox() {
  const [state, setState] = useState<Inbox & { countCode: string | null; slipCode: string | null }>({ counts: [], replies: [], orders: [], countCode: null, slipCode: null });
  useEffect(() => {
    let live = true;
    const key = shopKey();
    void Promise.all([shopCode(key, "count"), shopCode(key, "slip")]).then(([countCode, slipCode]) => { if (live) setState((s) => ({ ...s, countCode, slipCode })); });
    const load = async () => {
      if (document.hidden) return;
      try {
        const reply = await fetch("/api/inbox", { headers: { "x-shop-key": key } });
        if (!reply.ok) return;
        const box = (await reply.json()) as Inbox;
        if (live) setState((s) => ({ ...s, ...box }));
      } catch { /* tries again */ }
    };
    void load();
    const timer = setInterval(load, 10_000);
    return () => { live = false; clearInterval(timer); };
  }, []);
  return state;
}
