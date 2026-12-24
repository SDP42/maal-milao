import type { Metadata } from "next";
import Dukaan from "@/components/Dukaan";

export const metadata: Metadata = { title: "Dukaan | Maal Milao" };

export default function Page() {
  return <Dukaan />;
}
