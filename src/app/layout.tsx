import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Yatra_One } from "next/font/google";
import Install from "@/components/app/Install";
import Player from "@/components/story/Player";
import Host from "@/components/world/Host";
import "./globals.css";

const anek = Anek_Devanagari({ subsets: ["latin", "devanagari"], axes: ["wdth"], variable: "--font-anek" });
/** Used only for lettering painted inside the 3D lane. */
const sign = Yatra_One({ weight: "400", subsets: ["latin", "devanagari"], variable: "--font-sign" });

export const metadata: Metadata = {
  title: "Maal Milao | Count it before you pay for it",
  description: "A kirana owner says what arrived and photographs the bill. Maal Milao shows what does not match before the money changes hands.",
  appleWebApp: { capable: true, title: "Maal Milao", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { themeColor: "#14211f", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="hi-Latn" className={`${anek.variable} ${sign.variable}`}><body><Host />{children}<Install /><Player /></body></html>;
}
