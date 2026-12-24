import type { Metadata } from "next";
import Kahani from "@/components/Kahani";

export const metadata: Metadata = { title: "The story | Maal Milao", description: "One shop, one day: the problem and the app in six short chapters." };

export default function Page() {
  return <Kahani />;
}
