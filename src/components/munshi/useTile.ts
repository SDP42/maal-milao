"use client";

import { useEffect } from "react";
import { useHost } from "@/components/munshi/Host";
import type { Ear } from "@/components/munshi/useMunshi";
import type { Line } from "@/lib/speech/lines";

/** Lets an open tile listen for its own words. Anything it does not know goes on to Munshi. */
export function useWords(ear: Ear) {
  const { setEar } = useHost().m;
  useEffect(() => setEar(ear, true));
}
export function useTile() {
  const { m } = useHost();
  /** Opens WhatsApp with the message ready. Sending stays with the owner. Browsers may refuse a page nobody tapped for. */
  const send = (href: string, q: string) => {
    const page = window.open(href, "_blank");
    if (page) page.opener = null;
    const say: Line = page ? { hi: "व्हाट्सएप खोल दिया। भेजना आपको है।", show: "WhatsApp khol diya. Bhejna aapko hai." } : { hi: "ब्राउज़र ने रोक दिया। व्हाट्सएप वाला बटन एक बार दबाइए।", show: "Browser ne rok diya. WhatsApp wala button ek baar dabaiye." };
    m.reply(say, q);
  };
  return { m, send };
}
