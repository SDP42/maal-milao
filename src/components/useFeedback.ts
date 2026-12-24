"use client";

import { useEffect, useState } from "react";
import { SAMPLE_FEEDBACK, shopCode, shopKey, type Feedback } from "@/lib/shop/feedback";

/** This shop's feedback, checked again every 15 seconds while the page is open. */
export function useFeedback() {
  const [state, setState] = useState<{ list: Feedback[]; code: string | null; saved: boolean }>({ list: SAMPLE_FEEDBACK, code: null, saved: true });
  useEffect(() => {
    let live = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const key = shopKey();
        const code = await shopCode(key);
        const reply = await fetch("/api/feedback", { headers: { "x-shop-key": key } });
        const body = reply.ok ? await reply.json() : { feedback: [], saved: true };
        if (live) setState({ list: [...body.feedback, ...SAMPLE_FEEDBACK], code, saved: body.saved });
      } catch { /* samples stay on screen without internet */ }
    };
    void load();
    const timer = setInterval(load, 15_000);
    return () => { live = false; clearInterval(timer); };
  }, []);
  return state;
}
