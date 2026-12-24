"use client";

import { useState, type ReactNode } from "react";
import { useLang } from "@/lib/i18n/local";
import { change } from "@/lib/shop/book";
import type { Plan } from "@/lib/shop/events";

export const rs = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;
export const each = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const day = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export const setPlan = (p: Partial<Plan>) => change((b) => ({ ...b, plan: { ...b.plan, ...p } }));
export const send = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function Card({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) {
  const { t } = useLang();
  return <section className={wide ? "wide" : undefined} data-mark={title}><h2>{t(title)}</h2>{children}</section>;
}
/** A number box. Empty means not told, which is never treated as zero. */
export function Num({ label, value, onChange, unit }: { label: string; value: number | undefined; onChange: (n: number | undefined) => void; unit?: string }) {
  const { t } = useLang();
  const [text, setText] = useState(value === undefined ? "" : String(value));
  return <label className="num-field"><span>{t(label)}</span><span>{unit}<input type="number" min={0} step="any" inputMode="decimal" value={text} onChange={(e) => { setText(e.target.value); const n = Number(e.target.value); onChange(e.target.value === "" || !(n >= 0) ? undefined : n); }} /></span></label>;
}
/** The message is ready; the owner reads it and sends it. */
export function Message({ text, label = "WhatsApp" }: { text: string; label?: string }) {
  const { t } = useLang();
  return <a className="btn quiet small" target="_blank" rel="noreferrer" href={send(text)}>{t(label)}</a>;
}
