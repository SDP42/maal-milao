import type { MetadataRoute } from "next";

/** Makes the site installable: its own window on a laptop, its own icon on a phone or tablet. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Maal Milao", short_name: "Maal Milao", lang: "hi",
    description: "Count the goods aloud, photograph the bill, and hear what does not match.",
    start_url: "/aaj", scope: "/", display: "standalone", orientation: "any",
    background_color: "#14211f", theme_color: "#14211f", categories: ["business", "productivity"],
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/mask.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Nayi delivery", url: "/dukaan" },
      { name: "Munshi", url: "/aaj" },
      { name: "Dashboard", url: "/dashboard" },
    ],
  };
}
