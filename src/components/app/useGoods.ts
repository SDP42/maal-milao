"use client";

import { useSyncExternalStore } from "react";
import type { Product } from "@/lib/engine/types";
import { PRODUCTS } from "@/lib/shop/sample";

const NONE: Product[] = [];
const still = () => () => {};
/** Someone else's phone does not know a real shop's items. Their words are kept as said, and the owner's phone matches them. */
export const useGoods = () => useSyncExternalStore(still, () => (location.hash === "#apni" ? NONE : PRODUCTS), () => PRODUCTS);
