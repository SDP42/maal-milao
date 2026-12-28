"use client";

import { turn } from "@/components/app/Leaf";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { pick } from "@/components/app/follow";
import { setPrefs, usePrefs } from "@/components/app/prefs";
import { useInbox } from "@/components/app/useInbox";
import Dock from "@/components/munshi/Dock";
import type { CallDraft } from "@/components/munshi/Panels";
import Room from "@/components/munshi/Room";
import { useModel } from "@/components/munshi/useModel";
import { useMunshi } from "@/components/munshi/useMunshi";
import { useFeedback } from "@/components/useFeedback";
import type { Wish } from "@/lib/agent/contact";
import { helpLine, type Steer } from "@/lib/agent/screens";
import { TILE } from "@/lib/agent/tiles";
import type { Shop } from "@/lib/agent/tools";
import type { Look, Panel, Place } from "@/lib/agent/types";
import { canSpeak } from "@/lib/i18n/langs";
import type { Part } from "@/lib/shop/advice";
import { catalogue, getBook, getServerBook, subscribe } from "@/lib/shop/book";
import { brief } from "@/lib/shop/brief";
import type { Span } from "@/lib/shop/insights";
import { withPrices } from "@/lib/shop/profit";
import type { Line } from "@/lib/speech/lines";
import { onRehearse, rehearsing } from "@/lib/story/rehearse";
import { sampleOrders } from "@/lib/shop/busy";

export type Open = Panel | "helper";
export type BahiPart = "dena" | "maal" | "supplier" | "grahak";
interface HostState {
  m: ReturnType<typeof useMunshi>; shop: Shop; now: Date | null; greeting: Line | null;
  inbox: ReturnType<typeof useInbox>; feedback: ReturnType<typeof useFeedback>;
  open: Open | null; setOpen: Dispatch<SetStateAction<Open | null>>; draft: CallDraft | null; setDraft: Dispatch<SetStateAction<CallDraft | null>>;
  room: boolean; onOpen: (panel: Panel | "delivery" | "dashboard") => void; onContact: (wish: Wish | null) => void;
  part: Part; setPart: (p: Part) => void; bahi: BahiPart; setBahi: (p: BahiPart) => void; span: Span; setSpan: (s: Span) => void;
  /** Figures the owner said, for the calculators on the page. The key changes each time, so the boxes start again from them. */
  fill: { key: number; mark: string; values: NonNullable<Look["fill"]> } | null;
}
const Ctx = createContext<HostState | null>(null);
export function useHost(): HostState { const h = useContext(Ctx); if (!h) throw new Error("Outside the shop screens"); return h; }

const PATH = (place: Place) => `/${place.split("/")[0]}`;
const seen = (el: Element) => el.getClientRects().length > 0;
const find = (mark: string) => [...document.querySelectorAll(`[data-mark="${CSS.escape(mark)}"]`)].find(seen) ?? null;

export default function MunshiHost({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const feedback = useFeedback();
  const box = useInbox();
  const model = useModel(book);
  const { wake } = usePrefs();
  const [now, setNow] = useState<Date | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [room, setRoom] = useState<{ wish: Wish | null } | null>(null);
  const [draft, setDraft] = useState<CallDraft | null>(null);
  const [part, setPart] = useState<Part>("do");
  const [bahi, setBahi] = useState<BahiPart>("dena");
  const [span, setSpan] = useState<Span>(30);
  const [fill, setFill] = useState<HostState["fill"]>(null);
  // The sample shop has two made-up orders, so its order screen is not empty. An owner's shop shows only real ones.
  const inbox = useMemo(() => (now && !book.own && !rehearsing() ? { ...box, orders: [...box.orders, ...sampleOrders(now)] } : box), [box, now, book.own]);
  useEffect(() => { const first = setTimeout(() => setNow(new Date()), 0); const every = setInterval(() => setNow(new Date()), 60_000); return () => { clearTimeout(first); clearInterval(every); }; }, []);

  const shop: Shop = useMemo(() => ({ book, feedback: feedback.list, products: withPrices(book, catalogue(book)), model, now: now ?? new Date(0), waiting: inbox.counts.length, orders: inbox.orders }), [book, feedback.list, model, now, inbox.counts.length, inbox.orders]);
  const greeting = useMemo(() => (now ? brief(book, feedback.list, inbox.counts.length, catalogue(book), now) : null), [book, feedback.list, inbox.counts.length, now]);

  // The heavier screens are fetched while the owner is still looking at this one.
  useEffect(() => { const t = setTimeout(() => { void import("@/components/dashboard/Board"); void import("@/components/setup/ShuruForm"); }, 2500); return () => clearTimeout(t); }, []);

  const at = useRef(path);
  useEffect(() => { at.current = path; }, [path]);
  const showing = useRef(open);
  useEffect(() => { showing.current = open; }, [open]);
  const go = useCallback((to: string) => { if (at.current !== to) router.push(to, { transitionTypes: turn(at.current, to) }); }, [router]);
  const onOpen = useCallback((panel: Panel | "delivery" | "dashboard") => {
    if (panel === "delivery") return go("/dukaan");
    if (panel === "dashboard") return go("/dashboard");
    if (panel === "call") { setOpen(null); return setRoom({ wish: null }); }
    setDraft(null); setOpen(panel === "suppliers" ? "dues" : panel); go("/aaj");
  }, [go]);
  const onContact = useCallback((wish: Wish | null) => { setOpen(null); setRoom({ wish }); }, []);

  const clear = () => document.querySelectorAll("[data-said]").forEach((e) => e.removeAttribute("data-said"));
  /** Turns to a place, lights up the part being spoken about and brings it into view. */
  const onLook = useCallback(async (look: Look | null) => {
    clear();
    if (!look) return;
    const [page, inner] = look.place.split("/");
    if (page === "aage" && inner) setPart(inner as Part);
    if (page === "bahi" && inner) setBahi(inner as BahiPart);
    if (page === "aaj" && (inner || at.current !== "/aaj")) { if (inner === "call") setRoom({ wish: null }); else { setDraft(null); setOpen(inner ? (inner as Open) : null); } }
    if (look.fill && look.mark) setFill({ key: Date.now(), mark: look.mark, values: look.fill });
    // What is spoken about may already be on this page, folded away.
    const here = look.mark ? document.querySelector(`[data-mark="${CSS.escape(look.mark)}"]`) : null;
    if (here && at.current !== PATH(look.place)) { here.closest("details")?.setAttribute("open", ""); here.setAttribute("data-said", ""); here.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); return; }
    go(PATH(look.place));
    const mark = look.mark;
    // A new page needs a moment. Reading starts only once the part is really there.
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 80));
      if (at.current !== PATH(look.place)) continue;
      const el = mark ? find(mark) : null;
      if (!mark) return;
      if (!el) continue;
      clear();
      el.setAttribute("data-said", "");
      el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: el.getBoundingClientRect().height > innerHeight * 0.6 ? "start" : "center" });
      return;
    }
  }, [go]);

  const onSteer = useCallback((steer: Steer): Line | null => {
    const screen = at.current.slice(1);
    switch (steer.do) {
      case "help": return (screen === "aaj" && showing.current && TILE[showing.current]?.help) || helpLine(screen);
      case "close": case "back": clear(); if (screen === "aaj") setOpen(null); else go("/aaj"); return null;
      case "scroll": { const sheet = [...document.querySelectorAll(".sheet-over, .room, .app .sheet")].find((e) => seen(e) && e.scrollHeight > e.clientHeight + 8 && getComputedStyle(e).overflowY !== "visible"); (sheet ?? window).scrollBy({ top: steer.by * innerHeight * 0.7, behavior: "smooth" }); return null; }
      case "story": go("/kahani"); return null;
      case "big": setPrefs({ big: steer.on }); return { hi: "ठीक है।", show: "Theek hai." };
      case "quiet": setPrefs({ voice: steer.on ? "silent" : "busy" }); return { hi: "ठीक है।", show: "Theek hai." };
      case "lang": pick(steer.lang); return canSpeak(steer.lang) ? { hi: "ठीक है, अब इसी भाषा में बात करते हैं।", show: "Theek hai, ab isi bhasha mein baat karte hain." } : { hi: "यह भाषा लिखकर दिखाऊंगी। इसे अभी बोल नहीं सकती।", show: "Yeh bhasha likhkar dikhaungi. Ise abhi bol nahi sakti." };
      default: return null;
    }
  }, [go]);

  const m = useMunshi({ shop, greeting, counter: path === "/aaj", onOpen, onContact, onLook, onSteer });

  const { forget, on, toggle: mic } = m;
  useEffect(() => onRehearse(() => { forget(); setOpen(null); setRoom(null); if (rehearsing() && on) void mic(); }), [forget, on, mic]);

  // One tap once, then only the voice: opens the mic by itself where the owner chose that and the browser already allows it.
  const { listen } = m;
  useEffect(() => {
    if (!wake) return;
    let live = true;
    void navigator.permissions?.query({ name: "microphone" as PermissionName }).then((p) => { if (live && p.state === "granted") void listen(); }).catch(() => {});
    return () => { live = false; };
  }, [wake, listen]);

  // On a laptop the space bar is the microphone, unless someone is typing or on a button.
  const { toggle } = m;
  useEffect(() => {
    const space = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || (e.target as HTMLElement).closest("input, textarea, select, button, a, summary, [role=button]")) return;
      e.preventDefault();
      void toggle();
    };
    addEventListener("keydown", space);
    return () => removeEventListener("keydown", space);
  }, [toggle]);

  return (
    <Ctx.Provider value={{ m, shop, now, greeting, inbox, feedback, open, setOpen, draft, setDraft, room: !!room, onOpen, onContact, part, setPart, bahi, setBahi, span, setSpan, fill }}>
      {children}
      {!room && <Dock path={path} />}
      {room && <Room key={JSON.stringify(room.wish)} m={m} shop={shop} wish={room.wish} onClose={() => setRoom(null)} onNumber={() => { setRoom(null); setDraft(null); setOpen("call"); go("/aaj"); }} />}
    </Ctx.Provider>
  );
}
