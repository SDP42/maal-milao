"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Frame from "@/components/app/Frame";
import { usePrefs } from "@/components/app/prefs";
import { useBays } from "@/components/app/useBays";
import type { Stack } from "@/components/scene/packs";
import { useHost } from "@/components/munshi/Host";
import Packet, { backLine, type PacketHandle } from "@/components/Packet";
import Polite from "@/components/Polite";
import Tay from "@/components/Tay";
import Snap, { type SnapHandle } from "@/components/voice/Snap";
import Orb, { type OrbState } from "@/components/voice/Orb";
import { checkDelivery, type Back, type Owed } from "@/lib/engine/check";
import { parseCount } from "@/lib/engine/count";
import { damagedIn } from "@/lib/engine/damage";
import { isGoods, isLoose, LABEL } from "@/lib/engine/loose";
import { matchProduct, normalise } from "@/lib/engine/match";
import type { Bill, BillLine, CountLine, MatchedLine } from "@/lib/engine/types";
import { useLang } from "@/lib/i18n/local";
import { useWorld } from "@/components/world/store";
import { addDelivery, alreadySaved, catalogue, getBook, getServerBook, makeDelivery, pastRates, subscribe } from "@/lib/shop/book";
import { openDeals, settleDeals, type Fixed } from "@/lib/shop/deals";
import { addPack, owedBy, setClaims } from "@/lib/shop/care";
import { keepDraft, leaveDraft, readDraft } from "@/lib/shop/draft";
import { addExpiry, removeExpiry } from "@/lib/shop/expiry";
import { netOf, type Seen } from "@/lib/shop/packet";
import { margins, withPrices } from "@/lib/shop/profit";
import { aboutBill, feedbackLine } from "@/lib/shop/feedback";
import { SAMPLE_BILL, SAMPLE_COUNT } from "@/lib/shop/sample";
import { setTongue, tongueOf } from "@/lib/shop/tongue";
import { onRehearse, rehearsing } from "@/lib/story/rehearse";
import { shrink } from "@/components/app/photo";
import { makeSlip, packSlip } from "@/lib/shop/slip";
import { T } from "@/lib/i18n/say";
import { joined, owingLine, politeLine, resultLine, saidBack, spokenName, tornLine, type Line } from "@/lib/speech/lines";
import { quickCall } from "@/lib/agent/run";
import { languageIn } from "@/lib/agent/screens";
import { figures } from "@/lib/agent/said";
import { yesNo } from "@/lib/agent/talk";
import { forRules } from "@/lib/i18n/hindi";

const rupee = (n: number | null) => (n === null ? "?" : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
const COLOURS = ["#2d7a5f", "#7a4bb0", "#b4552b", "#3a6ea5"];
const YES = /(^|\s)(haan|han|haa|yes|theek|हां|हाँ|ठीक)(?=\s|$|[.,।!])|(^|\s)(likh|save|लिख|सेव)\s*(do|lo|dijiye|dena|kar|karo|दो|लो|दीजिए|देना|कर|करो)(?=\s|$|[.,।!])/i;
const WAIT = /(^|\s)(nahi|nahin|mat|ruko|rukiye|नहीं|नही|मत|रुको|रुकिए)(?=\s|$|[.,।!])/i;

const asText = (b: Blob) => new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = fail; r.readAsDataURL(b); });

function NumberBox({ value, label, onChange }: { value: number | null; label: string; onChange: (n: number | null) => void }) {
  return <input className="num" type="number" inputMode="decimal" min={0} aria-label={label} value={value ?? ""} placeholder="?" onChange={(e) => onChange(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))} />;
}

export default function Dukaan() {
  const [counts, setCounts] = useState<CountLine[]>([]);
  const [countDone, setCountDone] = useState(false);
  const [bill, setBill] = useState<Bill | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [heard, setHeard] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"" | "bill">("");
  const { voice: persona } = usePrefs();
  const { m, shop, inbox, feedback: { list: feedback } } = useHost();
  const { reply, setEar, hush } = m;
  const { t, show } = useLang();
  const [from, setFrom] = useState<string | null>(null);
  const [camera, setCamera] = useState(false);
  const snap = useRef<SnapHandle>(null);
  const [typed, setTyped] = useState("");
  const [saved, setSaved] = useState<number | null>(null);
  const [proof, setProof] = useState<string | null>(null);
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const goods = catalogue(book);
  const [packs, setPacks] = useState<Record<string, number | undefined>>({});
  const products = useMemo(() => goods.map((p) => (p.id in packs ? { ...p, packSize: packs[p.id] } : p)), [goods, packs]);
  const say = useCallback((l: Line) => reply(l), [reply]);
  /** Rates the supplier put right after being asked, with what that saved. */
  const [fixed, setFixed] = useState<Fixed>({});
  // The bill is checked against what was agreed before it was saved, not after.
  const [closed, setClosed] = useState<ReturnType<typeof openDeals> | null>(null);
  const deals = useMemo(() => closed ?? openDeals(book), [closed, book]);

  /** Packets shown to the camera, and what goes back because its date is too near. */
  const [seen, setSeen] = useState<Record<string, Seen>>({});
  const [back, setBack] = useState<Record<string, Back>>({});
  const packet = useRef<PacketHandle>(null);
  /** What this supplier still owed from before, once the owner takes it off this bill. */
  const [owed, setOwed] = useState<Owed[]>([]);
  const owing = useMemo(() => owedBy(book, bill?.supplier ?? null).filter((o) => !owed.some((x) => x.id === o.id)), [book, bill, owed]);

  const ready = countDone && !!bill;
  const result = useMemo(() => (ready ? checkDelivery(counts, bill!, products, pastRates(book), { sizes: packs, deals, back, owed }) : null), [ready, counts, bill, products, book, packs, deals, back, owed]);
  const line = useMemo(() => (result ? resultLine(result, products, persona) : null), [result, products, persona]);
  const polite = useMemo(() => (result ? politeLine(result, products) : null), [result, products]);
  const supplier = bill?.supplier ?? "Supplier";
  const tongue = tongueOf(book, supplier);

  const eaten = useMemo(() => (result && saved === null ? margins(book, withPrices(book, products), result.lines.filter((l) => l.product && l.rate !== null && l.lastRate && l.rate > l.lastRate.rate).map((l) => ({ productId: l.product!.id, rate: l.rate! }))).filter((m) => m.lost > 0 && result.lines.some((l) => l.product?.id === m.productId)) : []), [result, saved, book, products]);
  const [dates, setDates] = useState<Record<string, string>>({});
  const [lots, setLots] = useState<Record<string, string>>({});
  // Correcting a date replaces the lot written a moment ago.
  const setDate = (item: string, productId: string, pieces: number | null, date: string) => {
    setDates((d) => ({ ...d, [item]: date }));
    if (date && !/^20\d\d-/.test(date)) return;
    if (lots[item]) removeExpiry(lots[item]);
    const id = date ? addExpiry(productId, date, pieces) : null;
    setLots((x) => ({ ...x, [item]: id ?? "" }));
  };
  const repeat = saved === null && !!bill && alreadySaved(book, bill);
  const complaints = useMemo(() => (ready ? aboutBill(feedback, bill!, products) : []), [ready, feedback, bill, products]);

  const announce = useCallback((nextCounts: CountLine[], nextBill: Bill, { sizes = packs, out = back } = {}) => {
    const list = products.map((p) => (p.id in sizes ? { ...p, packSize: sizes[p.id] } : p));
    const now = getBook();
    const old = owedBy(now, nextBill.supplier).filter((o) => !owed.some((x) => x.id === o.id));
    const told = resultLine(checkDelivery(nextCounts, nextBill, list, pastRates(now), { sizes, deals: openDeals(now), back: out, owed }), list, persona);
    say(old.length ? joined([told, owingLine(nextBill.supplier!, old.reduce((n, o) => n + Math.round(o.rupees * 100), 0) / 100)]) : told);
  }, [persona, products, packs, back, owed, say]);

  const save = () => {
    if (!result || !bill || result.payable === null || repeat || saved !== null) return;
    const before = openDeals(getBook());
    if (!addDelivery(makeDelivery(bill, result, proof))) return setNote(t("Is phone par save nahi hua."));
    setClosed(before);
    settleDeals(bill, result, fixed);
    setClaims(result.findings.filter((f) => f.kind === "old_claim").map((f) => String(f.evidence.id)), "got");
    // A packet that was read is remembered: its date for what stays, its weight and MRP for next time.
    const now = catalogue(getBook());
    for (const l of result.lines) {
      const s = seen[l.item], id = l.product?.id ?? now.find((p) => p.name === l.item)?.id, stays = (l.counted ?? 0) - (l.back ?? 0);
      if (!s || !id) continue;
      if (s.date && stays > 0) setDate(l.item, id, stays, s.date);
      const net = netOf(s.label.net);
      if (net && s.label.mrp) addPack(id, net, s.label.mrp);
    }
    setSaved(result.payable);
    say({ hi: "लिख दिया।", show: "Likh diya." });
  };

  /** The supplier kept his word after being asked: the bill takes the agreed rates. */
  const agree = () => {
    if (!result || !bill || saved !== null || result.agreed === null) return;
    const wrong = result.findings.filter((f) => f.kind === "rate_deal");
    const at = (l: BillLine) => wrong.find((f) => (f.productId ? matchProduct(l.text, products).product?.id === f.productId : l.text === f.item));
    setBill({ ...bill, ...(result.added?.percent ? { tax: result.added.percent } : {}), lines: bill.lines.map((l) => { const f = at(l); return f ? { ...l, rate: Number(f.evidence.fair), amount: null } : l; }) });
    setNote("");
    setFixed((all) => ({ ...all, ...Object.fromEntries(wrong.map((f) => [f.item, f.rupees ?? 0])) }));
    say({ hi: T`ठीक है। अब ${result.agreed} रुपये बनते हैं। लिख दूं?`, show: `Theek hai. Ab ${rupee(result.agreed)} bante hain. Likh doon?` });
  };

  /** Freight, mixed GST or a discount: the owner has read the printed total and says it is right. */
  const gap = saved === null ? result?.findings.find((f) => f.kind === "bill_sum")?.rupees ?? null : null;
  const takeTotal = () => { if (bill && gap !== null) { const next = { ...bill, extra: gap }; setBill(next); announce(counts, next); } };

  const giveBack = (item: string, pieces: number, date: string | null, clear = false) => {
    if (!result || !bill || saved !== null) return;
    const id = result.lines.find((l) => l.item === item)?.product?.id;
    // Goods that are not on the list may be kept under the name that was said.
    const said = counts.filter((c) => (id ? matchProduct(c.spoken, products).product?.id === id : !!matchProduct(c.spoken, [{ id: "one", name: item, aliases: [], color: "", shape: "box" }]).product)).map((c) => c.spoken);
    const key = id ?? item;
    // Torn pieces still go back when more are handed back for their date.
    const torn = clear ? 0 : [key, ...said].map((k) => back[k]?.torn ?? 0).find(Boolean) ?? 0;
    const all = Math.min(pieces + torn, result.lines.find((l) => l.item === item)?.counted ?? 0);
    const next = Object.fromEntries([...Object.entries(back).filter(([k]) => k !== key && !said.includes(k)), ...(all ? [[key, { pieces: all, date: pieces ? date : null, ...(torn ? { torn } : {}) }]] : [])]);
    setBack(next);
    say(backLine(item, spokenName(item, products), all, checkDelivery(counts, bill, products, pastRates(book), { sizes: packs, deals, back: next, owed }).payable));
  };
  /** Takes what the supplier still owed off this bill. It is closed in the book only when the bill is saved. */
  const takeOff = () => {
    if (!result || !bill || saved !== null || !owing.length) return;
    const next = [...owed, ...owing];
    const pay = checkDelivery(counts, bill, products, pastRates(book), { sizes: packs, deals, back, owed: next }).payable;
    setOwed(next);
    say(pay === null ? { hi: "ठीक है, घटा दिया।", show: "Theek hai, ghata diya." } : { hi: T`ठीक है, घटा दिया। अब ${pay} रुपये बनते हैं। लिख दूं?`, show: `Theek hai, ghata diya. Ab ${rupee(pay)} bante hain. Likh doon?` });
  };

  const hear = (text: string): boolean => {
    const { rest, bad } = damagedIn(text);
    const fresh = parseCount(rest);
    const known = fresh.filter((l) => (l.quantity !== null && matchProduct(l.spoken, products).product) || isGoods(l));
    const id = (l: Pick<CountLine, "spoken">) => matchProduct(l.spoken, products).product?.id ?? normalise(l.spoken);
    // Torn pieces belong to something counted now or just before.
    const torn = bad.flatMap((b) => { const l = [...fresh, ...counts].find((c) => c.quantity !== null && id(c) === id(b)); return l ? [{ l, pieces: Math.min(b.quantity, l.quantity!) }] : []; });
    if (!torn.length && !fresh.some((l) => l.quantity !== null)) return false;
    setHeard(text);
    setNote("");
    // Saying an item again replaces its earlier number.
    const next = [...counts];
    for (const l of fresh) {
      const at = next.findIndex((c) => id(c) === id(l));
      if (at >= 0) next[at] = l; else next.push(l);
    }
    const out = { ...back, ...Object.fromEntries(torn.map(({ l, pieces }) => [matchProduct(l.spoken, products).product?.id ?? l.spoken, { pieces, date: null, torn: pieces }])) };
    setCounts(next);
    setBack(out);
    setSaved(null);
    if (ready) announce(next, bill!, { out });
    // Each number is said back, so a wrong one is heard at once.
    else if (known.length || torn.length) say(joined([...(known.length ? [saidBack(known, products)] : []), ...torn.map(({ l, pieces }) => tornLine(matchProduct(l.spoken, products).product?.name ?? l.spoken, pieces, products))]));
    return true;
  };

  const savedReading = (story = false) => {
    setBill(SAMPLE_BILL);
    setSaved(null);
    if (countDone) announce(counts, SAMPLE_BILL);
    if (!story) setNote(t("Live AI abhi nahi mila. Yeh is sample bill ki pehle se save ki hui reading hai."));
  };
  /** Only our own sample bill has a saved reading to fall back on. A photo someone took is read live or not at all. */
  const readBill = async (file: Blob, sample = false) => {
    setBusy("bill");
    setNote("");
    try {
      setCamera(false);
      const small = await shrink(file);
      setPhoto((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(small); });
      setProof(await asText(await shrink(small, 700, 0.6)));
      const form = new FormData();
      form.append("photo", new File([small], "bill.jpg", { type: "image/jpeg" }));
      const reply = await fetch("/api/bill", { method: "POST", body: form, signal: AbortSignal.timeout(sample ? 12_000 : 45_000) });
      const body = await reply.json();
      if (!reply.ok) throw new Error(body.error);
      setBill(body.bill);
      setSaved(null);
      if (countDone) announce(counts, body.bill);
      else setNote(t("Bill padh liya. Pehle ginti poori kijiye, phir bill ke number dikhenge."));
    } catch (e) {
      if (sample) return savedReading();
      setNote(e instanceof Error && e.message && e.message !== "Failed to fetch" ? e.message : "Photo nahi khuli. Phir se koshish kijiye.");
    } finally { setBusy(""); }
  };

  const finishCount = () => { setCountDone(true); if (bill) announce(counts, bill); else say({ hi: "अब बिल दिखाइए। बोलिए, फ़ोटो लो।", show: "Ab bill dikhaiye. Boliye, photo lo." }); };
  const sampleBill = async () => { if (rehearsing()) return savedReading(true); const file = await fetch("/samples/bill.jpg").then((r) => (r.ok ? r.blob() : null)).catch(() => null); if (file) await readBill(file, true); else savedReading(); };
  const openCamera = () => { setCamera(true); say({ hi: "कैमरा खुला है। बिल सामने रखिए और बोलिए, फ़ोटो लो।", show: "Camera khula hai. Bill saamne rakhiye aur boliye, photo lo." }); };

  const reset = () => { hush(); setCamera(false); setCounts([]); setCountDone(false); setBill(null); setPhoto(null); setProof(null); setHeard(""); setNote(""); setSaved(null); setFrom(null); setDates({}); setLots({}); setPacks({}); setFixed({}); setClosed(null); setSeen({}); setBack({}); setOwed([]); };
  useEffect(() => onRehearse(reset));
  // A half-done delivery is brought back, and is kept again only after that.
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const first = setTimeout(() => {
      const d = readDraft();
      if (d) { setCounts(d.counts); setCountDone(d.countDone); setBill(d.bill); setProof(d.proof); setPhoto(d.proof); setPacks(d.packs); setFrom(d.from); setFixed(d.fixed); setSeen(d.seen ?? {}); setBack(d.back ?? {}); setOwed(d.owed ?? []); setNote(t("Adhoori delivery wahin se khuli hai.")); }
      setOpened(true);
    }, 0);
    return () => { clearTimeout(first); leaveDraft(); };
    // Read once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (opened) keepDraft(saved === null && (counts.length || bill) ? { counts, countDone, bill, proof, packs, from, fixed, seen, back, owed } : null); }, [opened, saved, counts, countDone, bill, proof, packs, from, fixed, seen, back, owed]);
  const waiting = !counts.length && !countDone ? inbox.counts : [];
  const askBox = result?.findings.filter((f) => f.kind === "ask_unit") ?? [];
  // The field stays while a size is being typed, so "24" is not cut off at "2".
  const sizeKey = (l: MatchedLine) => l.product?.id ?? l.item;
  const sized = result?.lines.filter((l) => sizeKey(l) in packs || askBox.some((f) => f.item === l.item)) ?? [];
  /** The whole check by voice: count, done, camera, photo, yes. Anything else goes on to Munshi. */
  const onWords = (text: string, heard: string, called: boolean): boolean | "pass" => {
    const is = (r: RegExp) => r.test(text) || r.test(heard);
    // "Haan" right after "wapas kar dein?" answers that, and does not save the bill.
    if (saved === null && packet.current?.words(text, heard)) return true;
    if (camera && is(/photo|foto|khi+ch|khee?nch|le lo|capture|snap|फोटो|फ़ोटो|खींच|खिंच|ले लो/i)) { snap.current?.take(); return true; }
    if (camera && is(/^\W*(band|close|cancel|बंद)/i)) { setCamera(false); return true; }
    if (result?.agreed != null && is(/maan ga[yi]|man ga[yi]|rate (theek|sahi|kam) k(ar|iya)|agreed|मान ग|रेट (ठीक|सही|कम) क/i)) { agree(); return true; }
    if (gap !== null && is(/(total|jod|टोटल|जोड़).{0,14}(sahi|theek|thik|right|सही|ठीक)/i)) { takeTotal(); return true; }
    if (result && saved === null && (YES.test(text) || yesNo(text) === "yes" || yesNo(heard) === "yes") && !WAIT.test(text) && !/\p{Nd}/u.test(text) && text.trim().split(/\s+/).length <= 5) { save(); return true; }
    if (is(/(sample|namoon[ae]|सैंपल|नमून).{0,12}bill|(सैंपल|नमून).{0,12}बिल|sample invoice/i) && !bill) { void sampleBill(); return true; }
    if (is(/(sample|namoon[ae]|सैंपल|नमून).{0,12}(ginti|count|गिनती)/i) && !counts.length) return hear(SAMPLE_COUNT);
    if (is(/(ginti|count|गिनती).{0,10}(poor|ho ga|khatam|done|complete|finish|पूर|हो ग)|bas itna|itna hi|बस इतना|इतना ही|that.?s all/i) && counts.length) { finishCount(); return true; }
    if (is(/(aur|phir) gin|और गिन|count more/i) && countDone) { setCountDone(false); return true; }
    if (is(/photo|foto|camera|bill (dikha|padh|scan|lo)|फोटो|फ़ोटो|कैमरा|बिल (दिखा|पढ़|लो)/i) && !bill) { openCamera(); return true; }
    if (is(/helper.{0,12}(ginti|count)|हेल्पर.{0,12}गिनती/i) && waiting.length) { const c = waiting[0]; setCounts(c.body.lines); setFrom(c.body.name); setCountDone(true); if (bill) announce(c.body.lines, bill); return true; }
    if (is(/shuru se|nayi delivery|naye? sire|start (over|again)|शुरू से|नई डिलीवरी/i)) { reset(); return true; }
    // "Supplier ko Tamil mein bolo" speaks to him in Tamil. The app itself stays in the owner's language.
    const named = polite && languageIn(text);
    if (named && is(/supplier|driver|deliver|bhai|unhe|unko|inhe|inko|usko|use |सप्लायर|ड्राइवर|डिलीवरी|भाई|भैया|उन्हें|उनको|इन्हें|इनको|उसको|उसे/i)) { setTongue(supplier, named); void m.tellIn(polite, named); return true; }
    if (polite && is(/supplier.{0,10}(suna|bol|kaho)|bolkar suna|सप्लायर.{0,10}(सुना|बोल|कहो)/i)) { if (tongue) void m.tellIn(polite, tongue); else say(polite); return true; }
    if (line && is(/farak|kya mila|result|फर्क|फ़र्क|क्या मिला/i) && text.split(/\s+/).length <= 6) { say(line); return true; }
    if (owing.length && result && saved === null && is(/(pehle|pahle|pichh?l|puran|claim|baaki|baki|पहले|पिछल|पुरान|क्लेम|बाकी).{0,24}(ghata|kaat|kat do|minus|adjust|less|घटा|काट|कम कर)|(take off|take away|deduct|minus|cut).{0,20}(old|previous|earlier|last|claim|due)|(old|previous|earlier|last).{0,20}(off|minus|deduct)/i)) { takeOff(); return true; }
    // "Do Surf phate hue" is about these goods when Surf was just counted.
    if (saved === null && (counts.length || !ready)) { const { rest, bad } = damagedIn(text); const mine = [...parseCount(rest).filter((l) => l.quantity !== null), ...counts].map((l) => matchProduct(l.spoken, products).product?.id ?? normalise(l.spoken)); if (bad.some((b) => mine.includes(matchProduct(b.spoken, products).product?.id ?? normalise(b.spoken)))) return hear(text); }
    // "Gupta ne Surf 118 bola" is a promise about a rate. It is not a count of 118.
    const known = quickCall(text, shop);
    if (known?.tool === "deal" || known?.tool === "deals") return false;
    // "Do Maggi becha" or "5 Maggi kharab" is for the book, not this delivery.
    if (/bech|bik|sold|udhaa?r|kharab|toot|phat|daa?m|price|phone|call|बेच|बिक|उधार|खराब|ख़राब|टूट|दाम|फोन|फ़ोन|\?|kitn|kya|कितन|क्या/i.test(text)) return false;
    const goodsSaid = parseCount(text).filter((l) => (l.quantity !== null && matchProduct(l.spoken, products).product) || isGoods(l));
    // "Ek bori mein kitne kilo?" is answered with a number alone.
    const size = askBox[0] && !goodsSaid.some((l) => matchProduct(l.spoken, products).product) ? figures(text).at(-1) : undefined;
    if (size) { const next = { ...packs, [askBox[0].productId ?? askBox[0].item]: size }; setHeard(text); setPacks(next); announce(counts, bill!, { sizes: next }); return true; }
    if (goodsSaid.length) return hear(text);
    // Talk in the shop is let pass. Only words meant for Munshi go further.
    return !called && !known ? "pass" : false;
  };
  useEffect(() => setEar(onWords, true));
  /** Typed words are read the same way as spoken ones. What is not about this delivery goes to Munshi. */
  const write = (typed: string) => {
    const text = forRules(typed, typed);
    hush();
    if (m.pending || (quickCall(text, shop) && !damagedIn(text).bad.length)) return void m.hear(text);
    if (onWords(text, text, true) === true || hear(text)) return;
    // A sentence with no count in it is a question.
    if (text.split(/\s+/).length > 2) return void m.hear(text);
    setNote(t("Ginti samajh nahi aayi. Aise boliye: Surf 18, Maggi 40."));
  };

  const setCount = (i: number, quantity: number | null) => { setSaved(null); setCounts((c) => c.map((l, k) => (k === i ? { ...l, quantity, unit: l.unit === "unknown" ? "piece" : l.unit } : l))); };
  const setLine = (i: number, change: Partial<BillLine>) => { setSaved(null); setBill((b) => b && { ...b, lines: b.lines.map((l, k) => (k === i ? { ...l, ...change } : l)) }); };

  const stacks = useMemo<Stack[]>(() => {
    const map = new Map<string, Stack>();
    const add = (text: string, key: "counted" | "billed", amount: number) => {
      const p = matchProduct(text, products).product;
      const id = p?.id ?? normalise(text);
      const s = map.get(id) ?? { id, label: (p?.name ?? text).replace(/\s+\d+\s?(kg|g|l|ml)$/i, ""), color: p?.color ?? COLOURS[map.size % COLOURS.length], shape: p?.shape, counted: 0, billed: 0 };
      s[key] += amount;
      map.set(id, s);
    };
    // A 50 kilo sack is drawn as a few packs, not fifty.
    const pieces = (l: CountLine | BillLine, text: string) => (isLoose(l.unit) ? Math.max(1, Math.round((l.quantity ?? 0) / 5)) : (l.quantity ?? 0) * (l.unit === "case" ? matchProduct(text, products).product?.packSize ?? 1 : 1));
    counts.forEach((l) => add(l.spoken, "counted", pieces(l, l.spoken)));
    if (ready) bill!.lines.forEach((l) => add(l.text, "billed", pieces(l, l.text) + (l.free ?? 0)));
    return [...map.values()].slice(0, 6);
  }, [counts, bill, ready, products]);

  const bays = useBays(book);
  useWorld({ shot: ready ? "scale" : countDone ? "bill" : "count", free: "left", stacks, hasBill: ready, bays, lit: null });
  const slipLink = result && bill && result.payable !== null && result.findings.length && inbox.slipCode ? `/parchi/${inbox.slipCode}#${packSlip(makeSlip(bill, result, polite, tongue))}` : null;

  const orb: OrbState = busy || m.mode === "thinking" ? "thinking" : m.mode === "speaking" ? "speaking" : m.on ? "listening" : "idle";
  const step = saved !== null ? 4 : ready ? 3 : countDone ? 2 : 1;

  const over = (
    <>
      <div className="tags" aria-hidden><span>{t("Aapne gina")}</span><span>{t("Bill mein likha")}</span></div>
      {line && <div key={line.show} className="verdict" data-ok={!result!.findings.length || undefined} role="status"><strong>{t(result!.findings.length ? "Rukiye" : "Sab sahi")}</strong><p>{show(line).replace(/^(Rukiye|Sab sahi hai)\.\s*/, "")}</p></div>}
    </>
  );

  return (
    <Frame tab="/dukaan" over={over}>
      <ol className="steps" aria-label="Steps">{["Count", "Bill", "Farak", "Haan"].map((s, i) => <li key={s} aria-current={step === i + 1 ? "step" : undefined} data-done={step > i + 1 || undefined}>{t(s)}</li>)}</ol>
      {!ready && <h1>{countDone ? t("Ab bill dikhaiye.") : t("Kya kya aaya? Bolkar giniye.")}</h1>}
      <div className="voice">
        <Orb state={orb} level={m.level} onPress={() => void m.toggle()} label={ready ? t("“Haan” boliye, ya ginti theek kijiye") : t("Dabaiye aur giniye")} />
        {heard && <p className="heard">“{heard}”</p>}
        {from && <p className="heard">{t("Helper ki ginti")}: {from}</p>}
        {note && <p className="note" role="alert">{note}</p>}
        <form className="type" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { write(typed.trim()); setTyped(""); } }}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={`${t("Ya likhiye")}: Surf 18, Maggi 40`} aria-label="Type the count" />
          <button className="btn quiet">{t("Likho")}</button>
        </form>
      </div>

      {waiting.map((c) => <div className="row lift" key={c.id}><div><b>{t("Helper ki ginti")}: {c.body.name}</b><small>{c.body.lines.map((l) => `${l.spoken} ${l.quantity ?? "?"}`).join(", ")}</small></div><button type="button" className="btn quiet" onClick={() => { setCounts(c.body.lines); setFrom(c.body.name); setCountDone(true); if (bill) announce(c.body.lines, bill); }}>{t("Yahi ginti lo")}</button></div>)}

      {!counts.length && !bill && !book.own && <div className="row"><div><b>{t("Pehli baar?")}</b><small>{t("Sample maal se poora kaam dekhiye.")}</small></div><button type="button" className="btn quiet" onClick={() => hear(SAMPLE_COUNT)}>{t("Sample ginti")}</button></div>}

      {!counts.length && !bill && <details className="block word-of"><summary>{t("Supplier ne kya bola tha?")}{deals.length > 0 && <b>{deals.length}</b>}</summary><Tay /></details>}

      {counts.length > 0 && !ready && (
        <section className="block"><h2>{t("Aapki ginti")}</h2>
          <ul className="count-list">{counts.map((l, i) => { const p = matchProduct(l.spoken, products).product; return (
            <li key={`${l.spoken}${i}`}><span>{p?.name ?? l.spoken}{LABEL[l.unit] && <small>{t(LABEL[l.unit]!)}</small>}{back[p?.id ?? l.spoken] && <small className="lost">{back[p?.id ?? l.spoken].pieces} {t(back[p?.id ?? l.spoken].torn === back[p?.id ?? l.spoken].pieces ? "kharab" : "wapas")}</small>}</span><NumberBox value={l.quantity} label={`Count of ${p?.name ?? l.spoken}`} onChange={(n) => setCount(i, n)} /><button type="button" className="x" aria-label={`Remove ${l.spoken}`} onClick={() => setCounts((c) => c.filter((_, k) => k !== i))}>×</button></li>
          ); })}</ul>
          {!countDone ? <button type="button" className="btn main wide" onClick={finishCount}>{t("Ginti poori")}</button> : <button type="button" className="btn quiet" onClick={() => setCountDone(false)}>{t("Aur ginna hai")}</button>}
        </section>
      )}

      {(countDone || !counts.length) && !bill && (
        <section className="block">
          {camera ? <Snap ref={snap} onPhoto={(b) => void readBill(b)} onFail={() => { setCamera(false); setNote(t("Camera nahi khula. Neeche se photo chuniye.")); }} onClose={() => setCamera(false)} /> : <button type="button" className="btn quiet wide" disabled={!!busy} onClick={openCamera}>{t("Bolkar photo lo")}</button>}
          <label className={`btn wide file ${countDone ? "main" : "quiet"}`}>{busy === "bill" ? t("Bill padh rahi hoon") : t("Bill ki photo lijiye")}<input type="file" accept="image/*" capture="environment" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readBill(f); }} /></label>
          <label className="btn quiet wide file">{t("Phone mein rakha bill chuniye")}<input type="file" accept="image/*" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readBill(f); }} /></label>
          <button type="button" className="link" disabled={!!busy} onClick={() => void sampleBill()}>{t("Sample bill lagaiye")}</button>
        </section>
      )}

      {result && bill && (
        <section className="block result"><h2>{bill.supplier ?? "Supplier"} <small>{bill.number}</small></h2>
          <table className="match"><thead><tr><th>{t("Maal")}</th><th>{t("Gina")}</th><th>{t("Bill")}</th><th>{t("Rate")}</th></tr></thead><tbody>
            {result.lines.map((l) => {
              const at = bill.lines.findIndex((b) => (l.product ? matchProduct(b.text, products).product?.id === l.product.id : b.text === l.item));
              const ci = counts.findIndex((c) => (l.product ? matchProduct(c.spoken, products).product?.id === l.product.id : c.spoken === (l.said ?? l.item)));
              return (
                <tr key={l.item} data-state={l.state}><th scope="row">{l.item}{l.unit !== "piece" && <small>{t(LABEL[l.unit]!)}</small>}</th>
                  <td><NumberBox label={`Count of ${l.item}`} value={ci >= 0 ? counts[ci].quantity : null} onChange={(n) => (ci >= 0 ? setCount(ci, n) : setCounts((c) => [...c, { spoken: l.item, quantity: n, unit: l.unit }]))} />{!!l.back && <button type="button" className="link small" aria-label={`${l.item}: ${t("Rehne do")}`} onClick={() => giveBack(l.item, 0, null, true)}>{l.back} {t("wapas")} ×</button>}</td>
                  <td>{at >= 0 ? <NumberBox label={`Billed quantity of ${l.item}`} value={bill.lines[at].quantity} onChange={(n) => setLine(at, { quantity: n })} /> : "–"}</td>
                  <td>{at >= 0 ? <NumberBox label={`Rate of ${l.item}`} value={bill.lines[at].rate} onChange={(n) => setLine(at, { rate: n })} /> : "–"}{l.agreed !== null ? l.agreed !== l.rate && <small>{t("tay")} ₹{l.agreed}</small> : l.lastRate && l.rate !== null && l.lastRate.rate !== l.rate && <small>{t("pehle")} ₹{l.lastRate.rate}</small>}</td></tr>
              );
            })}
          </tbody></table>
          {sized.map((l) => <label key={l.item} className="field inline">{l.item}: {t(l.unit === "piece" ? "Ek dabbe mein kitne?" : "Ek bori mein kitne kilo?")}<NumberBox label={`Size of one pack of ${l.item}`} value={packs[sizeKey(l)] ?? l.product?.packSize ?? null} onChange={(n) => setPacks((all) => ({ ...all, [sizeKey(l)]: n || undefined }))} /></label>)}
          <dl className="sum"><div><dt>{t("Bill")}</dt><dd>{rupee(result.billTotal)}</dd></div>{result.added && <div><dt>{result.added.percent ? `GST ${result.added.percent}%` : t("Bill mein alag se")}</dt><dd>{result.added.rupees < 0 ? "−" : "+"}{rupee(Math.abs(result.added.rupees))}</dd></div>}{owed.length > 0 && <div><dt>{t("Pehle ka ghataya")}</dt><dd>−{rupee(result.findings.filter((f) => f.kind === "old_claim").reduce((n, f) => n + Math.round((f.rupees ?? 0) * 100), 0) / 100)}</dd></div>}<div className="big"><dt>{t(owed.length || Object.keys(back).length ? "Ab dene hain" : "Jo maal aaya")}</dt><dd key={result.payable}>{rupee(result.payable)}</dd></div>{result.agreed !== null && <div className="word"><dt>{t("Jo tay hua tha")}</dt><dd>{rupee(result.agreed)}</dd></div>}</dl>
          {gap !== null && <button type="button" className="btn quiet wide" onClick={takeTotal}>{t("Chhapa hua total sahi hai")}: {rupee(result.billTotal)}</button>}
          {owing.length > 0 && saved === null && !repeat && <div className="row lift"><div><b>{t("Pehle ka baaki")}: {rupee(owing.reduce((n, o) => n + Math.round(o.rupees * 100), 0) / 100)}</b><small>{owing.map((o) => `${o.item} × ${o.pieces}`).join(", ")}</small></div><button type="button" className="btn quiet" onClick={takeOff}>{t("Is bill mein ghata do")}</button></div>}
          {result.agreed !== null && saved === null && <button type="button" className="btn quiet wide" onClick={agree}>{t("Supplier maan gaya")}: {rupee(result.agreed)}</button>}
          {saved === null && <Packet ref={packet} shop={shop} lines={result.lines} seen={seen} sample={!book.own} onSeen={(item, s) => setSeen((all) => ({ ...all, [item]: s }))} onBack={giveBack} say={say} />}
          {eaten.map((m) => <p key={m.productId} className="note">{m.item}: {t("rate badha, munafa ghata")} {rupee(m.lost)}. {t("Ab ek par bachega")} {rupee(m.margin)}.</p>)}
          {result.payable === null && <p className="note">{t("Pehle upar ka sawaal poora kijiye. Tab tak rakam nahi bataungi.")}</p>}
          {repeat && <p className="note">{t("Yeh bill pehle se bahi mein hai. Do baar nahi likhungi.")}</p>}
          {saved === null ? <button type="button" className="btn main wide" disabled={result.payable === null || repeat} onClick={save}>{t("Haan, likh do")}: {rupee(result.payable)}</button> : <p className="saved">{t("Likh diya.")} {rupee(saved)} <Link href="/bahi">{t("Bahi mein dekho")}</Link></p>}
          {saved !== null && <div className="block"><h2>{t("Packet ki tareekh likho")}</h2><ul className="count-list">{result.lines.filter((l) => l.product && l.counted && l.counted > (l.back ?? 0)).map((l) => <li key={l.item}><span>{l.item}</span><input type="date" aria-label={`${l.item}: ${t("Expiry ki tareekh")}`} value={dates[l.item] ?? ""} onChange={(e) => setDate(l.item, l.product!.id, l.counted! - (l.back ?? 0), e.target.value)} /></li>)}</ul></div>}
          {polite && <Polite line={polite} supplier={supplier} tongue={tongue} slip={slipLink} silent={persona === "silent"} onSay={() => { if (tongue) void m.tellIn(polite, tongue); else say(polite); }} />}
          {complaints.length > 0 && <div className="heard-from"><h3>{t("Grahak ne kaha tha")}</h3>{complaints.map((f) => { const l = feedbackLine(f, products); return <div key={f.id}><p>“{f.text}”{f.sample && <small> sample</small>}</p><button type="button" className="link" disabled={persona === "silent"} onClick={() => say(l)}>{t("Supplier ko sunao")}</button></div>; })}</div>}
          {photo && <details><summary>{t("Bill ki photo")}</summary><Image src={photo} alt="The bill that was read" width={870} height={640} unoptimized /></details>}
        </section>
      )}
      {(counts.length > 0 || bill) && <button type="button" className="link" onClick={reset}>{saved === null ? t("Shuru se") : t("Nayi delivery")}</button>}
      <p className="fine">{t("Sample dukaan. Galti ho sakti hai, paise dene se pehle khud dekhiye. Aadhaar, bank details ya OTP na daalein.")}</p>
    </Frame>
  );
}
