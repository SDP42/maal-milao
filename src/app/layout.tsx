import type { Metadata, Viewport } from "next";
import { Baloo_2, Mukta, Yatra_One } from "next/font/google";
import "./globals.css";

const yatra = Yatra_One({ weight: "400", subsets: ["latin", "devanagari"], variable: "--font-yatra" });
const baloo = Baloo_2({ subsets: ["latin", "devanagari"], variable: "--font-baloo" });
const mukta = Mukta({ weight: ["400", "600", "800"], subsets: ["latin", "devanagari"], variable: "--font-mukta" });

export const metadata: Metadata = {
  title: "Maal Milao | Maal gino, bill dikhao",
  description: "Count the goods aloud, photograph the bill, and hear what does not match before you pay. A voice tool for kirana shops.",
};
export const viewport: Viewport = { themeColor: "#0c3b35" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="hi-Latn" className={`${yatra.variable} ${baloo.variable} ${mukta.variable}`}><body>{children}</body></html>;
}
