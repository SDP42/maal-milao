import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Gino from "@/components/Gino";

export const metadata: Metadata = { title: "Helper ki ginti | Maal Milao", robots: { index: false } };

async function Shop({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[0-9a-f]{20}$/.test(code)) notFound();
  return <Gino code={code} />;
}
export default function Page({ params }: { params: Promise<{ code: string }> }) {
  return <Suspense fallback={<main className="app guest" />}><Shop params={params} /></Suspense>;
}
