import { ViewTransition, type ReactNode } from "react";

/** The screens in the order they sit in the ledger, and how each lies: the counter itself, a page at its side, or a wide page over it. */
const ORDER = ["/aaj", "/dukaan", "/bahi", "/aage", "/dashboard"];
const KIND = ["home", "leaf", "leaf", "spread", "spread"];
/** Between two pages of one kind the leaf is turned over, forward or back. Otherwise one is put away and the other opened. */
export function turn(from: string, to: string): string[] {
  const a = ORDER.indexOf(from), b = ORDER.indexOf(to.split("?")[0]);
  if (b < 0 || a === b) return [];
  return a < 0 || KIND[a] !== KIND[b] ? ["change"] : [b > a ? "turn-on" : "turn-back"];
}

type Kind = "home" | "leaf" | "spread";
/** The leaf itself. Must hold one element. */
export function Leaf({ kind, children }: { kind: Kind; children: ReactNode }) {
  return <ViewTransition name={kind} default="none" share={{ "turn-on": `${kind}-on`, "turn-back": `${kind}-back`, default: "none" }} enter="none" exit="none">{children}</ViewTransition>;
}
/** The whole screen, for opening and putting away. React plays this only when it is the outermost part of a page. */
export function Screen({ kind, children }: { kind: Kind; children: ReactNode }) {
  return <ViewTransition default="none" enter={{ change: `${kind}-open`, default: "none" }} exit={{ change: `${kind}-shut`, default: "none" }}>{children}</ViewTransition>;
}
