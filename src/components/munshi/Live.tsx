"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useEffect, useRef, useState } from "react";
import { Mouth } from "@/lib/agent/mouth";
import { yesNo } from "@/lib/agent/talk";
import { useLang } from "@/lib/i18n/local";
import type { useMunshi } from "./useMunshi";

type M = ReturnType<typeof useMunshi>;

/**
 * The ElevenLabs agent as Munshi's ears and voice. It has three tools and no figures of its own:
 * every sentence with a number comes from our lookups, and a write needs a "haan" that we heard ourselves.
 */
function Talk({ m, onOver }: { m: M; onOver: () => void }) {
  const { t } = useLang();
  const now = useRef(m);
  useEffect(() => { now.current = m; });
  const mouth = useRef(new Mouth());
  const said = useRef("");
  const [pin, setPin] = useState("");
  const [note, setNote] = useState("");

  const report = async (ms?: number) => {
    const say = await mouth.current.take(ms);
    await new Promise((r) => setTimeout(r, 80)); // the screen catches up, so `pending` is current
    const { pending, live } = now.current;
    return JSON.stringify({ say: say || "यह मुझे नहीं पता।", needs_yes: !!pending, more_steps: !!live && !live.over && !pending });
  };
  const talk = useConversation({
    clientTools: {
      ask_shop: async ({ words }: { words?: string }) => { if (!words) return "No words."; await now.current.hear(words); return report(4_000); },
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
    onMessage: ({ message, source }: { message: string; source: string }) => { if (source === "user") said.current = message; },
    onError: () => setNote("ElevenLabs ne jawab nahi diya."),
    onDisconnect: () => now.current.lend(null),
  });
  const end = useRef(() => {});
  useEffect(() => { end.current = () => { void talk.endSession(); }; });
  useEffect(() => { const { lend } = now.current; return () => { lend(null); end.current(); }; }, []);

  const start = async () => {
    setNote("");
    try {
      const r = await fetch("/api/live", { method: "POST", headers: { "x-call-pin": pin } });
      const out = await r.json();
      if (!r.ok) return setNote(out.error);
      if (m.on) await m.toggle();
      m.lend((line, hold) => mouth.current.say(line, hold));
      await talk.startSession({ signedUrl: out.url });
    } catch { m.lend(null); setNote("ElevenLabs ne jawab nahi diya."); }
  };
  if (talk.status === "connected") return <p className="live-on" role="status"><i data-loud={talk.isSpeaking || undefined} />{t(talk.isSpeaking ? "ElevenLabs bol raha hai" : "ElevenLabs sun raha hai")}<button type="button" className="btn light small" onClick={() => { void talk.endSession(); onOver(); }}>{t("Band karo")}</button></p>;
  return <form className="live-on" onSubmit={(e) => { e.preventDefault(); void start(); }}><input type="password" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} aria-label="PIN" placeholder="PIN" /><button className="btn light small" disabled={pin.length < 4 || talk.status === "connecting"}>{t("Shuru karo")}</button><button type="button" className="link" onClick={onOver}>{t("Hatao")}</button>{note && <span role="alert">{t(note)}</span>}</form>;
}
export default function Live(props: { m: M; onOver: () => void }) { return <ConversationProvider><Talk {...props} /></ConversationProvider>; }
