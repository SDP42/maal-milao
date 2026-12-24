import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Parchi from "@/components/Parchi";

export const metadata: Metadata = { title: "Bill ki parchi | Maal Milao", robots: { index: false } };

async function Shop({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[0-9a-f]{20}$/.test(code)) notFound();
  return <Parchi code={code} />;
}
export default function Page({ params }: { params: Promise<{ code: string }> }) {
  return <Suspense fallback={<main className="app guest" />}><Shop params={params} /></Suspense>;
}
