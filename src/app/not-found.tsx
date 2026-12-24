import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Raasta nahi mila | Maal Milao" };

/** A wrong or old link ends at a closed shutter, with the way back painted on it. */
export default function NotFound() {
  return (
    <main className="shut">
      <h1 lang="hi">यहाँ दुकान नहीं है</h1>
      <p>Link galat ya purana hai. Malik se naya link maangiye.</p>
      <Link className="btn light" href="/" transitionTypes={["change"]}>Dukaan par chalein</Link>
    </main>
  );
}
