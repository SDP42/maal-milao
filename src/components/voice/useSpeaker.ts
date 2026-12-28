"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { prefsNow } from "@/components/app/prefs";
import { canSpeak, SECOND_VOICE, type LangId } from "@/lib/i18n/langs";
import { dictFor } from "@/lib/i18n/local";
import { inHindiLetters } from "@/lib/i18n/hindi";
import { inLanguage } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";
import { rehearsing } from "@/lib/story/rehearse";
import { during, isMuted, munshiClip, stop } from "@/lib/story/sound";

/** The phone's own voice, for when our voice service cannot be reached. Only if it has this language. */
async function phoneVoice(text: string, lang: string, still: () => boolean, onStart?: () => void): Promise<boolean> {
  const synth = globalThis.speechSynthesis;
  if (!synth) return false;
  // Some browsers name their voices only a moment after they are first asked.
  if (!synth.getVoices().length) await new Promise<void>((done) => { const t = setTimeout(done, 1000); synth.addEventListener("voiceschanged", () => { clearTimeout(t); done(); }, { once: true }); });
  const short = lang === "od-IN" ? "or" : lang.slice(0, lang.indexOf("-"));
  const voice = synth.getVoices().find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === short);
  if (!voice || !still()) return false;
  // Chrome drops a sentence that is started while the last one is still being cancelled.
  for (let i = 0; i < 10 && (synth.speaking || synth.pending); i++) await new Promise((r) => setTimeout(r, 40));
  if (!still()) return false;
  return new Promise((done) => {
    const said = Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang });
    let begun = false, idle = 0;
    const asked = Date.now();
    const end = (heard: boolean) => { clearInterval(watch); done(heard); };
    // Some browsers never report the end, which would leave the microphone waiting for ever.
    const watch = setInterval(() => {
      if (!still()) return end(false);
      if (!begun) { if (Date.now() - asked > 5000) { synth.cancel(); end(false); } return; }
      idle = synth.speaking ? 0 : idle + 1;
      if (idle >= 3 || Date.now() - asked > 8000 + text.length * 200) end(true);
    }, 250);
    said.onstart = () => { begun = true; onStart?.(); };
    said.onend = () => end(true);
    said.onerror = () => end(false);
    synth.speak(said);
  });
}

/** Sentences already spoken by the second service, so a repeat is instant and costs nothing. */
const kept = new Map<string, Blob>();
let secondRest = 0;
async function secondVoice(text: string, lang: string): Promise<Blob | null> {
  if (!SECOND_VOICE.has(lang as LangId) || text.length > 400) return null;
  const old = kept.get(text);
  if (old) return old;
  if (Date.now() < secondRest) return null;
  try {
    const reply = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang, second: true }), signal: AbortSignal.timeout(11_000) });
    // Its free limit may be used up. Do not keep the owner waiting for the same refusal each time.
    if (!reply.ok) { secondRest = Date.now() + 90_000; return null; }
    const sound = await reply.blob();
    if (kept.size > 30) kept.delete(kept.keys().next().value!);
    kept.set(text, sound);
    return sound;
  } catch { return null; }
}

/** Languages close enough to Hindi in sound to be understood from a Hindi voice. */
const BY_HINDI = new Set<LangId>(["gu-IN", "mr-IN", "pa-IN", "ne-IN", "mai-IN", "kok-IN", "doi-IN", "sa-IN", "brx-IN", "bn-IN", "as-IN", "od-IN"]);
/** Until when to leave our voice service alone after it failed, so replies are not kept waiting. */
let restUntil = 0;

export type Sound = "none" | "coming" | "on" | "missing";

/** Speaks one line at a time, in the owner's language. A new line, or `quiet`, cuts off the last one. */
export function useSpeaker(silent = false) {
  const [speaking, setSpeaking] = useState(false);
  /** Whether sound is really playing, still being fetched, or could not be had. The screen says which. */
  const [sound, setSound] = useState<Sound>("none");
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  /** The same as `speaking`, but true at once and not only after the next draw. */
  const mouth = useRef(false);
  const isSpeaking = useCallback(() => mouth.current, []);
  const finish = useRef<() => void>(() => {});

  const quiet = useCallback(() => {
    turn.current++;
    audio.current?.pause();
    const synth = globalThis.speechSynthesis;
    if (synth?.speaking || synth?.pending) synth.cancel();
    if (rehearsing()) stop();
    audio.current = null;
    mouth.current = false;
    setSpeaking(false);
    setSound("none");
    finish.current();
  }, []);
  useEffect(() => () => { turn.current++; audio.current?.pause(); }, []);

  /** Resolves when the sentence has ended or was cut off. True means it was heard to the end. */
  const say = useCallback(async (line: Line, to?: LangId): Promise<boolean> => {
    // Read now, not at the last draw: the app may just have turned to the language it heard.
    const lang = to ?? prefsNow().lang;
    if (silent) return false;
    quiet();
    const mine = turn.current;
    mouth.current = true;
    setSpeaking(true);
    setSound(rehearsing() ? "on" : "coming");
    const began = () => { if (mine === turn.current) setSound("on"); };
    if (rehearsing()) {
      const still = () => mine === turn.current && rehearsing();
      const heard = await during(munshiClip(line.hi) ?? (isMuted() ? new Promise<boolean>((r) => setTimeout(() => r(false), 2500)) : phoneVoice(line.hi, "hi-IN", still)));
      if (mine === turn.current) { mouth.current = false; setSpeaking(false); }
      return heard;
    }
    const still = () => mine === turn.current;
    const over = (heard: boolean) => { if (still()) { mouth.current = false; setSpeaking(false); setSound(heard ? "none" : "missing"); } return heard; };
    const play = async (sound: Blob) => {
      if (!still()) return false;
      const url = URL.createObjectURL(sound);
      const player = new Audio(url);
      audio.current = player;
      let heard = false;
      try {
        const ended = new Promise<void>((done) => {
          finish.current = done;
          player.onended = () => { heard = true; done(); };
          player.onerror = () => done();
        });
        await player.play();
        began();
        await ended;
      } finally { URL.revokeObjectURL(url); }
      return heard;
    };
    let text = line.hi;
    let tongue = "hi-IN";
    const other = lang !== "hinglish" && lang !== "hi-IN" ? inLanguage(line, lang, await dictFor(lang)) : null;
    if (other) { text = other; tongue = lang; }
    // Without the sentence in this language it stays on screen, not read out in the wrong one.
    if (!canSpeak(lang) && !other) return over(false);
    if (canSpeak(lang) && Date.now() >= restUntil) {
      try {
        const reply = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang: tongue }), signal: AbortSignal.timeout(7000) });
        if (reply.ok) return over(await play(await reply.blob()));
        if (reply.status === 503) restUntil = Date.now() + 300_000;
        else if (reply.status > 500) restUntil = Date.now() + 60_000;
      } catch { restUntil = Date.now() + 60_000; /* the next voice tries */ }
    }
    // The phone's own voice is instant and free. The second service is slower, and knows languages most phones do not.
    if (await phoneVoice(text, tongue, still, began)) return over(true);
    if (!still()) return false;
    const clip = await secondVoice(text, tongue);
    try { if (clip && await play(clip)) return over(true); } catch { /* the last voice tries */ }
    // Never silent: a Hindi voice reads Gujarati, Marathi and their neighbours from the same sounds in Hindi letters.
    if (!still() || clip || !BY_HINDI.has(tongue as LangId)) return over(false);
    return over(await phoneVoice(inHindiLetters(text, tongue as LangId), "hi-IN", still, began));
  }, [quiet, silent]);

  return { speaking, isSpeaking, sound, say, quiet };
}
