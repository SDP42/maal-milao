"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { useBays } from "@/components/app/useBays";
import type { Stack } from "@/components/scene/packs";
import { begin, leave, OFF, onStory, speakIn, storyNow } from "@/components/story/engine";
import { useWorld } from "@/components/world/store";
import { SAMPLE_BOOK } from "@/lib/shop/book";
import { PRODUCTS, SAMPLE_BILL } from "@/lib/shop/sample";
import { CHAPTERS, type Board as Name, type Tongue } from "@/lib/story/chapters";
import { ARRIVED, sampleCheck } from "@/lib/story/sample";

const rs = (n: number | null) => `₹${(n ?? 0).toLocaleString("en-IN")}`;

/** What stands beside the lane while the narrator speaks. */
function Board({ name, tongue }: { name: Name; tongue: Tongue }) {
  const check = useMemo(() => sampleCheck(), []);
  const L = (en: string, hi: string) => (tongue === "en" ? en : hi);
  const lost = (check.billTotal ?? 0) - (check.payable ?? 0);
  if (name === "end") return <div className="tale-end"><h2>{L("The shop is open.", "दुकान खुली है।")}</h2><div className="acts"><button type="button" className="btn light" onClick={() => leave("/dukaan")}>{L("Check a delivery", "डिलीवरी जाँचो")}</button><button type="button" className="btn ghost" onClick={() => leave("/aaj")}>{L("Talk to Munshi", "मुंशी से बोलो")}</button><button type="button" className="btn ghost" onClick={() => leave()}>{L("All chapters", "सारे अध्याय")}</button></div></div>;
  return (
    <aside className="tale-board">
      {name === "unread" && <>
        <h2>{L("Signed. Not checked.", "दस्तख़त हो गए। जाँच नहीं।")}</h2>
        <table><thead><tr><th>{L("Goods", "माल")}</th><th>{L("Bill", "बिल")}</th><th>{L("Came", "आया")}</th></tr></thead><tbody>{SAMPLE_BILL.lines.map((l, i) => <tr key={l.text} data-off={l.quantity !== ARRIVED[i] || undefined}><th scope="row">{PRODUCTS[i].name}</th><td>{l.quantity}</td><td>{ARRIVED[i]}</td></tr>)}</tbody></table>
        <p>{L("Surf was ₹120 last time. This bill says ₹125.", "पिछली बार सर्फ ₹120 था। इस बिल में ₹125 है।")}</p></>}
      {name === "night" && <>
        <h2>{L("At closing time", "दुकान बंद करते समय")}</h2>
        <dl className="sum"><div><dt>{L("Paid", "दिए")}</dt><dd>{rs(check.billTotal)}</dd></div><div><dt>{L("For what came", "जो आया उसके")}</dt><dd>{rs(check.payable)}</dd></div><div className="big"><dt>{L("Gone", "गए")}</dt><dd>{rs(lost)}</dd></div></dl>
        <p>{L("A sample bill. How often this happens in real shops, we have not measured.", "यह नमूना बिल है। असली दुकानों में ऐसा कितनी बार होता है, हमने नापा नहीं है।")}</p></>}
      {name === "split" && <>
        <h2>{L("Who does what", "कौन क्या करता है")}</h2>
        <div className="tale-two"><div><h3>{L("The AI", "एआई")}</h3><ul><li>{L("Hears the words", "बात सुनता है")}</li><li>{L("Reads the bill photo", "बिल की फ़ोटो पढ़ता है")}</li><li>{L("Picks what to look up", "चुनता है क्या देखना है")}</li></ul></div>
          <div><h3>{L("Ordinary code", "सादा कोड")}</h3><ul><li>{L("Compares and adds up", "मिलाता और जोड़ता है")}</li><li>{L("Asks before it saves", "लिखने से पहले पूछता है")}</li><li>{L("Says “no record” when there is none", "न हो तो कहता है, “हिसाब नहीं है”")}</li></ul></div></div></>}
      {name === "honest" && <>
        <h2>{L("Not known yet", "अभी पता नहीं")}</h2>
        <ul className="tale-list"><li>{L("How it hears real people in a noisy shop", "शोर वाली दुकान में असली लोगों को कैसा सुनता है")}</li><li>{L("How it reads creased or handwritten bills", "मुड़े या हाथ से लिखे बिल कैसे पढ़ता है")}</li><li>{L("How much a real shop would save", "असली दुकान कितना बचाएगी")}</li></ul>
        <p>{L("Shop visits come next.", "अगला काम: दुकानों में जाकर देखना।")}</p></>}
    </aside>
  );
}

/** Where the story starts and rests: the lane, and the list of chapters. */
export default function Kahani() {
  const { on, tongue } = useSyncExternalStore(onStory, storyNow, () => OFF);
  const scene = on ? CHAPTERS[on.chapter].beats[on.beat].scene : null;
  const bays = useBays(SAMPLE_BOOK);
  const board = scene?.board;
  const stacks = useMemo<Stack[]>(() => (board === "unread" || board === "split" ? SAMPLE_BILL.lines.map((l, i) => ({ id: PRODUCTS[i].id, label: PRODUCTS[i].name.replace(/\s\d+\w+$/, ""), color: PRODUCTS[i].color, shape: PRODUCTS[i].shape, counted: ARRIVED[i], billed: l.quantity ?? 0 })) : []), [board]);
  useWorld({ shot: scene?.shot ?? "desk", free: scene?.free ?? "left", stacks, hasBill: stacks.length > 0, bays, lit: null });
  const L = (en: string, hi: string) => (tongue === "en" ? en : hi);
  if (on) return <main className="tale-stage">{scene?.board && !on.shut && <Board key={scene.board} name={scene.board} tongue={tongue} />}</main>;
  return (
    <main className="tale-menu" lang={tongue}>
      <header><Link href="/" className="brand" lang="hi">माल मिलाओ</Link><div className="tale-tongue" role="group" aria-label="Language">{(["en", "hi"] as const).map((x) => <button key={x} type="button" aria-pressed={tongue === x} onClick={() => speakIn(x)}>{x === "en" ? "English" : "हिंदी"}</button>)}</div></header>
      <div>
        <h1>{L("One shop, one day", "एक दुकान, एक दिन")}</h1>
        <p>{L("Six short chapters, told on the real app. It takes about three minutes.", "छह छोटे अध्याय, असली ऐप पर। लगभग तीन मिनट लगते हैं।")}</p>
        <button type="button" className="btn light" onClick={() => begin(0)}>{L("Start the story", "कहानी शुरू करो")}</button>
        <ol>{CHAPTERS.map((c, i) => <li key={c.id}><button type="button" onClick={() => begin(i)}><b>{c.title[tongue]}</b><span>{c.line[tongue]}</span></button></li>)}</ol>
        <small>{L("It plays on a copy of the sample shop, so your own book is not touched. All voices are computer-made.", "यह नमूना दुकान की कॉपी पर चलती है, आपके खाते को नहीं छूती। सारी आवाज़ें कंप्यूटर की हैं।")}</small>
      </div>
    </main>
  );
}
