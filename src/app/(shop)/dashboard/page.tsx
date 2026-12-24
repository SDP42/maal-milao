import type { Metadata } from "next";
import Dashboard from "@/components/Dashboard";

export const metadata: Metadata = { title: "Dashboard | Maal Milao" };

export default function Page() {
  return <Dashboard />;
}
