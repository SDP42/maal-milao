"use client";

import { useEffect, useState } from "react";
import { train, type Trained } from "@/lib/ml/forecast";
import { dateAt, sampleSales } from "@/lib/ml/sampleSales";

let ready: Trained | null = null;
/** Trains the forecast on this phone, once, after the screen has drawn. */
export function useModel(): Trained | null {
  const [model, setModel] = useState(ready);
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => { ready = train(sampleSales(), dateAt); setModel(ready); }, 600);
    return () => clearTimeout(t);
  }, []);
  return model;
}
