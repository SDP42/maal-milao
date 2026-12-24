"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useEffect, useRef, useState } from "react";
import { Mouth } from "@/lib/agent/mouth";
import { yesNo } from "@/lib/agent/talk";
import { LIVE_LANGS, spokenLang } from "@/lib/agent/voice";
import { dictFor, useLang } from "@/lib/i18n/local";
import { LANGS } from "@/lib/i18n/langs";
import { inLanguage } from "@/lib/i18n/say";
import { suppliersOf } from "@/lib/shop/book";
import type { Shop } from "@/lib/agent/tools";
import type { useMunshi } from "./useMunshi";

type M = ReturnType<typeof useMunshi>;

/**
 * The ElevenLabs agent as Munshi's ears and voice. It has three tools and no figures of its own:
 * every sentence with a number comes from our lookups, and a write needs a "haan" that we heard ourselves.
 */
function Talk({ m, shop, onOver }: { m: M; shop: Shop; onOver: () => void }) {
  const { t, lang } = useLang();
  const now = useRef(m);
  useEffect(() => { now.current = m; });
  const mouth = useRef(new Mouth());
  const said = useRef("");
  /** Whether the agent has said anything yet. A talk that ends before that never really began. */
  const met = useRef(false);
  /** Sentences are handed over in the owner's language, from our checked list, so the agent has no figure to translate. */
  const dict = useRef<(line: { hi: string; show: string }) => string>((line) => line.hi);
  const [pin, setPin] = useState("");
  const [note, setNote] = useState("");

  /** The agent sometimes asks the same thing twice. It gets the first answer again, so a job never starts over. */
  const asked = useRef<{ words: string; at: number; answer: Promise<string> } | null>(null);
  const speakIn = async (id: typeof lang) => {
    const list = await dictFor(id);
    dict.current = (line) => (id === "hinglish" ? line.hi : inLanguage(line, id, list) ?? line.hi);
  };

  const report = async (ms?: number) => {
    const say = await mouth.current.take(ms, dict.current);
    await new Promise((r) => setTimeout(r, 80)); // the screen catches up, so `pending` is current
    const { pending, live } = now.current;
    return JSON.stringify({ say: say || "यह मुझे नहीं पता।", needs_yes: !!pending, more_steps: !!live && !live.over && !pending });
  };
  const talk = useConversation({
    clientTools: {
      ask_shop: async ({ words }: { words?: string }) => { 
        if (!words) return "No words.";
        const before = asked.current;
        if (before?.words === words && Date.now() - before.at < 6_000) return before.answer;
        const answer = speakIn(spokenLang(words, lang)).then(() => now.current.hear(words)).then(() => report(4_000));
        asked.current = { words, at: Date.now(), answer };
        return answer;
      },
      next_step: async () => { mouth.current.next(); return report(); },
      owner_answer: async () => {
        // The agent cannot say yes for the owner. The owner's own last words are read by our rules.
        const choice = yesNo(said.current);
        if (!now.current.pending) return "Nothing is waiting for an answer.";
        if (!choice) return JSON.stringify({ say: "हां या नहीं बोलिए।", needs_yes: true, more_steps: false });
        said.current = "";
        mouth.current.next();
        now.current.settle(choice === "yes", choice === "yes" ? "Haan" : "Nahi");
        return report();
      },
    },
    onMessage: ({ message, source }: { message: string; source: string }) => { if (source === "user") said.current = message; else met.current = true; },
    onError: () => setNote("ElevenLabs abhi nahi mila. Munshi ka apna mic dabaiye."),
    // No credits, or a dropped line: our own voice, on Sarvam, takes over again.
    onDisconnect: ({ reason }: { reason: string }) => { now.current.lend(null); if (reason === "error" || (reason === "agent" && !met.current)) setNote("ElevenLabs abhi nahi mila. Munshi ka apna mic dabaiye."); },
  });
  const end = useRef(() => {});
  useEffect(() => { end.current = () => { void talk.endSession(); }; });
  useEffect(() => { const { lend } = now.current; return () => { lend(null); end.current(); }; }, []);

  const start = async () => {
    setNote("");
    met.current = false;
    try {
      const r = await fetch("/api/live", { method: "POST", headers: { "x-call-pin": pin } });
      const out = await r.json();
      if (!r.ok) return setNote(out.error);
      if (m.on) await m.toggle();
      asked.current = null;
      await speakIn(lang);
      m.lend((line, hold) => mouth.current.say(line, hold));
      const list = (names: string[]) => names.slice(0, 40).join(", ") || "none yet";
      await talk.startSession({
        signedUrl: out.url,
        overrides: { agent: { language: LIVE_LANGS[lang]!.code as "hi" } },
        // Names only, so it hears them right. Every figure still has to come from a tool. Customers' names are left out.
        dynamicVariables: {
          shop_name: shop.book.own?.name || "Sample shop",
          today: shop.now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
          owner_language: LANGS.find((l) => l[0] === lang)![2],
          items: list(shop.products.map((p) => p.name)),
          suppliers: list(suppliersOf(shop.book)),
        },
      });
    } catch { m.lend(null); setNote("ElevenLabs abhi nahi mila. Munshi ka apna mic dabaiye."); }
  };
  if (talk.status === "connected") return <p className="live-on" role="status"><i data-loud={talk.isSpeaking || undefined} />{t(talk.isSpeaking ? "ElevenLabs bol raha hai" : "ElevenLabs sun raha hai")}<button type="button" className="btn light small" onClick={() => { void talk.endSession(); onOver(); }}>{t("Band karo")}</button></p>;
  return <form className="live-on" onSubmit={(e) => { e.preventDefault(); void start(); }}><input type="password" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} aria-label="PIN" placeholder="PIN" /><button className="btn light small" disabled={pin.length < 4 || talk.status === "connecting"}>{t("Shuru karo")}</button><button type="button" className="link" onClick={onOver}>{t("Hatao")}</button>{(note || talk.status === "error") && <span role="alert">{t(note || "ElevenLabs abhi nahi mila. Munshi ka apna mic dabaiye.")}</span>}</form>;
}
export default function Live(props: { m: M; shop: Shop; onOver: () => void }) { return <ConversationProvider><Talk {...props} /></ConversationProvider>; }
