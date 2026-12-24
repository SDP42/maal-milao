import type { Metadata } from "next";
import Munshi from "@/components/Munshi";

export const metadata: Metadata = { title: "Munshi | Maal Milao" };

export default function Page() {
  return <Munshi />;
}
