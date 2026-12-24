"use client";

import { useEffect, useMemo, useState } from "react";
import { train, type Forecaster } from "@/lib/ml/forecast";
import { ownModel } from "@/lib/ml/own";
import { dateAt, sampleSales } from "@/lib/ml/sampleSales";
import type { Book } from "@/lib/shop/book";

let ready: Forecaster | null = null;
/** The sample shop trains on sample sales, once, after the screen has drawn. A real shop uses only its own sales. */
export function useModel(book: Book): Forecaster | null {
  const [model, setModel] = useState(ready);
  const own = !!book.own;
  useEffect(() => {
    if (ready || own) return;
    const t = setTimeout(() => { ready = train(sampleSales(), dateAt); setModel(ready); }, 600);
    return () => clearTimeout(t);
  }, [own]);
  const mine = useMemo(() => (own ? ownModel(book, new Date()) : null), [book, own]);
  return own ? mine : model;
}
/** What to say while there is no forecast. */
export const waitText = (book: Book) => (book.own ? "7 din ki bikri ke baad andaaza aayega" : "Andaaza ban raha hai");
