"use client";

import { useMemo } from "react";
import type { Bay } from "@/components/world/store";
import { incoming, type Book } from "@/lib/shop/book";
import { PRODUCTS } from "@/lib/shop/sample";

const SPARE = ["#2d7a5f", "#7a4bb0", "#b4552b", "#3a6ea5"];

/** Turns the book into shelves. A bay shows the last arrival, and is empty when the owner says it is finished. */
export function useBays(book: Book): Bay[] {
  return useMemo(() => incoming(book).slice(0, 8).map((g, i) => {
    const p = PRODUCTS.find((x) => x.id === g.productId);
    return { id: g.productId ?? g.item, label: g.item.replace(/\s+\d+\s?(kg|g|l|ml)$/i, ""), color: p?.color ?? SPARE[i % SPARE.length], pieces: g.pieces, finished: g.finished };
  }).sort((a, b) => a.id.localeCompare(b.id)), [book]);
}
