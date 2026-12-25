"use client";

import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { shrink } from "@/components/app/photo";
import Snap, { type SnapHandle } from "@/components/voice/Snap";
import type { Shop } from "@/lib/agent/tools";
import { figures } from "@/lib/agent/said";
import { itemIn } from "@/lib/agent/tiles";
import { parseCount } from "@/lib/engine/count";
import { matchProduct } from "@/lib/engine/match";
import type { MatchedLine } from "@/lib/engine/types";
import { useLang } from "@/lib/i18n/local";
import { T } from "@/lib/i18n/say";
import { checkPacket, packetLine, SAMPLE_PACKET, goodUntil, type Label, type Seen } from "@/lib/shop/packet";
import { spokenName, type Line } from "@/lib/speech/lines";
import { rehearsing } from "@/lib/story/rehearse";

const YES = /(^|\s)(haan|han|haa|yes|theek|हां|हाँ|ठीक)(?=\s|$|[.,।!])/i;
const NO = /(^|\s)(nahi|nahin|mat|rehne|rakh|no|नहीं|नही|मत|रहने|रख)(?=\s|$|[.,।!])/i;
const RETURN = /(wapas|waapas|lauta|return|वापस|लौटा).{0,12}(kar|de|bhej|le ja|कर|दे|भेज|ले जा)|^\W*return/i;
const SHOW = /(packet|pudi|expiry|tareekh|tarikh|पैकेट|एक्सपायरी|तारीख|तारीख़).{0,16}(dikha|dekh|photo|foto|scan|check|padh|jaan?ch|दिखा|देख|फोटो|फ़ोटो|पढ़|जांच|चेक)|(photo|check|फोटो|फ़ोटो).{0,12}(packet|पैकेट)/i;
const short = (item: string) => item.replace(/\s+\d+\s?(kg|g|l|ml)$/i, "");
const say2 = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export interface PacketHandle { /** True when the words were about a packet. */ words: (text: string, heard: string) => boolean }
interface Props {
  ref: Ref<PacketHandle>; shop: Shop; lines: MatchedLine[]; seen: Record<string, Seen>; sample: boolean;
  onSeen: (item: string, seen: Seen) => void;
  /** Hands this many pieces back at the door. Zero keeps them all. */
  onBack: (item: string, pieces: number, date: string | null) => void;
  say: (line: Line) => void;
}

/** Shows one packet to the camera before paying: until when is it good, and how many will this shop sell by then? */
export default function Packet({ ref, shop, lines, seen, sample, onSeen, onBack, say }: Props) {
  const { t } = useLang();
  const snap = useRef<SnapHandle>(null);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  /** A packet whose name fits nothing on this delivery. */
  const [stray, setStray] = useState<Label | null>(null);
  /** The item that "wapas kar dein?" was asked about. */
  const [asked, setAsked] = useState<string | null>(null);
  const [some, setSome] = useState<Record<string, string>>({});
  const came = lines.filter((l) => l.counted && l.unit === "piece");
  const lineOf = (item: string) => came.find((l) => l.item === item);
  const names = came.map((l) => ({ id: l.item, name: l.item, aliases: l.product?.aliases ?? [], color: "", shape: "box" as const }));
  const look = (l: MatchedLine, s: Seen) => checkPacket(shop, { productId: l.product?.id ?? null, came: l.counted!, rate: l.rate }, s);

  const place = (l: MatchedLine, s: Seen) => {
    setStray(null);
    onSeen(l.item, s);
    const c = look(l, s);
    setAsked(c.left ? l.item : null);
    setSome((all) => ({ ...all, [l.item]: String(c.left ?? "") }));
    say(packetLine(c, spokenName(l.item, shop.products), short(l.item)));
  };
  const take = (label: Label) => {
    const found = label.name ? matchProduct(`${label.name} ${label.net ?? ""}`, names).product ?? matchProduct(label.name, names).product : null;
    const l = found && lineOf(found.id);
    if (l) return place(l, { label, date: goodUntil(label)?.date ?? null });
    setStray(label);
    say({ hi: "यह कौन सा माल है?", show: "Yeh kaun sa maal hai?" });
  };
  const read = async (file: Blob, ours = false) => {
    setBusy(true); setNote(""); setCamera(false);
    try {
      const form = new FormData();
      form.append("photo", new File([await shrink(file)], "packet.jpg", { type: "image/jpeg" }));
      const reply = await fetch("/api/packet", { method: "POST", body: form, signal: AbortSignal.timeout(ours ? 12_000 : 45_000) });
      const body = await reply.json();
      if (!reply.ok) throw new Error(body.error);
      take(body.label);
    } catch (e) {
      // Only our own sample packet has a saved reading.
      if (ours) { setNote(t("Live AI abhi nahi mila. Yeh sample packet ki pehle se save ki hui reading hai.")); take(SAMPLE_PACKET); }
      else setNote(e instanceof Error && e.message && e.message !== "Failed to fetch" ? e.message : t("Photo nahi khuli. Phir se koshish kijiye."));
    } finally { setBusy(false); }
  };
  const ours = async () => { if (rehearsing()) return take(SAMPLE_PACKET); const file = await fetch("/samples/packet.jpg").then((r) => (r.ok ? r.blob() : null)).catch(() => null); if (file) await read(file, true); else take(SAMPLE_PACKET); };
  const open = () => { setNote(""); setCamera(true); say({ hi: "पैकेट की तारीख़ वाली तरफ़ दिखाइए और बोलिए, फ़ोटो लो।", show: "Packet ki tareekh wali taraf dikhaiye aur boliye, photo lo." }); };
  const give = (item: string, pieces: number) => { const l = lineOf(item); setAsked(null); if (l) onBack(item, Math.min(Math.max(0, Math.floor(pieces)), l.counted!), seen[item]?.date ?? null); };

  useImperativeHandle(ref, () => ({
    words(text, heard) {
      const is = (r: RegExp) => r.test(text) || r.test(heard);
      if (camera && is(/photo|foto|khi+ch|khee?nch|le lo|capture|snap|फोटो|फ़ोटो|खींच|खिंच|ले लो/i)) { snap.current?.take(); return true; }
      if (camera && is(/^\W*(band|close|cancel|बंद)/i)) { setCamera(false); return true; }
      if (stray) { const p = matchProduct(text, names).product; const l = p && lineOf(p.id); if (l) { place(l, { label: stray, date: goodUntil(stray)?.date ?? null }); return true; } }
      // An item named in the sentence comes before the packet that was just shown.
      const item = itemIn(text, names)?.id ?? asked ?? came.findLast((l) => seen[l.item]?.date)?.item;
      const brief = text.trim().split(/\s+/).length <= 6;
      if (item && is(RETURN)) {
        const l = lineOf(item)!, s = seen[item];
        const n = parseCount(text).find((c) => c.quantity !== null)?.quantity ?? figures(text).at(-1) ?? (s?.date ? look(l, s).left ?? l.counted! : null);
        if (n === null) say({ hi: T`${spokenName(item, shop.products)} कितने वापस करने हैं?`, show: `${short(item)} kitne wapas karne hain?` }); else give(item, n);
        return true;
      }
      if (asked && brief && is(NO)) { give(asked, 0); return true; }
      if (asked && brief && is(YES)) { give(asked, figures(text).at(-1) ?? look(lineOf(asked)!, seen[asked]).left ?? 0); return true; }
      if (is(/(sample|namoon[ae]|सैंपल|नमून).{0,12}(packet|पैकेट)/i)) { void ours(); return true; }
      if (is(SHOW)) { open(); return true; }
      return false;
    },
  }));

  if (!came.length) return null;
  return (
    <section className="block packet" data-mark="packet"><h3>{t("Ek packet dikhaiye")}</h3>
      <p>{t("Tareekh dekhkar bataungi ki aapki dukaan mein kitne bikenge.")}</p>
      {came.filter((l) => seen[l.item]).map((l) => {
        const s = seen[l.item], c = look(l, s), n = Number(some[l.item] ?? c.left ?? 0);
        return (
          <div key={l.item} className="one-packet" data-bad={!!c.left || (c.days !== null && c.days < 0) || undefined}>
            <b>{l.item}{c.date && c.days !== null && <>: {day(c.date)} {t("tak")}<small>{c.days < 0 ? t("tareekh nikal chuki") : `${c.days} ${t("din")}`}</small></>}</b>
            {(s.label.expiry || s.label.within) && <p className="printed">{t("Packet par chhapa")}: “{[s.label.made, s.label.within ?? s.label.expiry].filter(Boolean).join(", ")}”</p>}
            <label className="field inline">{t(c.date ? "Tareekh galat hai? Theek kijiye" : "Tareekh saaf nahi dikhi. Khud likhiye")}<input type="date" value={c.date ?? ""} onChange={(e) => { if (/^20\d\d-/.test(e.target.value)) place(l, { ...s, date: e.target.value, told: true }); }} /></label>
            {c.left !== null && c.days !== null && c.days >= 0 && <p>{t("Pehle se")} <b>{c.before}</b>, {t("aaye")} <b>{c.came}</b>, {t("tab tak bikenge lagbhag")} <b>{c.sells}</b>.</p>}
            {l.back ? <p className="gone"><b>{l.back} {t("wapas")}</b> <button type="button" className="link" onClick={() => give(l.item, 0)}>{t("Rehne do")}</button></p>
              : !!c.left && <div className="acts"><input className="num" type="number" inputMode="numeric" min={0} max={c.came} aria-label={`${l.item}: ${t("Kitne wapas?")}`} value={some[l.item] ?? c.left} onChange={(e) => setSome((all) => ({ ...all, [l.item]: e.target.value }))} /><button type="button" className="btn main" disabled={!(n > 0)} onClick={() => give(l.item, n)}>{n} {t("wapas karo")}</button><button type="button" className="btn quiet" onClick={() => give(l.item, 0)}>{t("Rakh lo")}</button></div>}
            {c.over && c.mrp !== null && <p className="lost">{t(c.over === "price" ? "Aapka daam packet ke MRP se upar hai" : "Bill ka rate packet ke MRP se upar hai")}: MRP {say2(c.mrp)}</p>}
            {c.shrunk && <p className="lost">{t("Packet chhota ya mehenga hua")}: {c.shrunk.from.grams} g, {say2(c.shrunk.from.mrp)} → {c.net} g, {say2(c.mrp!)}. {t("Har gram mehenga hua")} {c.shrunk.dearer}%</p>}
          </div>
        );
      })}
      {note && <p className="note" role="alert">{note}</p>}
      {stray && <div className="one-packet"><b>{t("Yeh kaun sa maal hai?")}</b><p className="printed">“{stray.name ?? "?"}”</p><div className="acts">{came.map((l) => <button key={l.item} type="button" className="btn quiet" onClick={() => place(l, { label: stray, date: goodUntil(stray)?.date ?? null })}>{l.item}</button>)}</div></div>}
      {camera ? <Snap ref={snap} hint={t("Tareekh saaf dikhe, phir boliye: photo lo")} onPhoto={(b) => void read(b)} onFail={() => { setCamera(false); setNote(t("Camera nahi khula. Neeche se photo chuniye.")); }} onClose={() => setCamera(false)} />
        : <div className="acts"><label className="btn quiet file">{busy ? t("Packet padh rahi hoon") : t("Packet ki photo")}<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void read(f); }} /></label><button type="button" className="btn quiet" disabled={busy} onClick={open}>{t("Bolkar photo lo")}</button>{sample && <button type="button" className="link" disabled={busy} onClick={() => void ours()}>{t("Sample packet")}</button>}</div>}
    </section>
  );
}

/** Said after goods are handed back, with what is left to pay. */
export const backLine = (item: string, hi: string, pieces: number, pay: number | null): Line => (pieces
  ? { hi: T`ठीक है। ${hi} ${pieces} वापस।${pay === null ? "" : T` अब ${pay} रुपये बनते हैं। लिख दूं?`}`, show: `Theek hai. ${short(item)} ${pieces} wapas.${pay === null ? "" : ` Ab ${say2(pay)} bante hain. Likh doon?`}` }
  : { hi: "ठीक है, रख लेते हैं।", show: "Theek hai, rakh lete hain." });
