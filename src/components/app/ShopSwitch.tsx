"use client";

import { useSyncExternalStore } from "react";
import { useLang } from "@/lib/i18n/local";
import { getBook, getServerBook, hasOwn, subscribe, switchShop } from "@/lib/shop/book";

/** One tap between the owner's shop and the filled sample shop. Hidden until there are two shops. */
export function ShopSwitch() {
  const { t } = useLang();
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const mine = useSyncExternalStore(subscribe, hasOwn, () => false);
  if (!book.own && !mine) return null;
  // A full load, so nothing from one shop stays on screen in the other.
  const go = () => { switchShop(book.own ? "sample" : "own"); location.reload(); };
  return <button type="button" className={`btn small shop-switch ${book.own ? "main" : "quiet"}`} onClick={go}>{t(book.own ? "Namoona dukaan" : "Apni dukaan kholo")} <span aria-hidden style={{ marginInlineStart: 8 }}>→</span></button>;
}
