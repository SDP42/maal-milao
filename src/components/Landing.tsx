"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Twin from "@/components/scene/Twin";
import type { Stack } from "@/components/scene/packs";

const BASE = [
  { id: "surf", label: "Surf", color: "#1f5fd0" },
  { id: "maggi", label: "Maggi", color: "#f6b80c" },
  { id: "parle", label: "Parle-G", color: "#e2672a" },
];
const with_ = (counted: number[], billed: number[]): Stack[] => BASE.map((b, i) => ({ ...b, counted: counted[i], billed: billed[i] }));
const SCENES: { stacks: Stack[]; hasBill: boolean; focus: "all" | "count" | "bill"; title: string; text: string }[] = [
  { stacks: with_([0, 0, 0], [0, 0, 0]), hasBill: false, focus: "all", title: "Maal aaya. Grahak khade hain.", text: "The delivery person wants a signature. Nobody has time to check twenty packets against a bill." },
  { stacks: with_([18, 40, 24], [0, 0, 0]), hasBill: false, focus: "count", title: "Gino. Bolkar.", text: "“Surf 18, Maggi 40, Parle-G 24.” Each packet you say lands on your side of the taraazu." },
  { stacks: with_([18, 40, 24], [20, 40, 24]), hasBill: true, focus: "bill", title: "Bill dikhao.", text: "One photo. What the supplier wrote lands on the other side, as paper." },
  { stacks: with_([18, 40, 24], [20, 40, 24]), hasBill: true, focus: "count", title: "Do Surf kam hain.", text: "The pink outlines are packets on the bill that never reached the counter. That is ₹250 on this sample bill." },
  { stacks: with_([20, 40, 24], [20, 40, 24]), hasBill: true, focus: "all", title: "Taraazu barabar. Ab paise do.", text: "You say one polite line, the two packets come off the van, and the scale settles." },
];

export default function Landing() {
  const story = useRef<HTMLDivElement>(null);
  const shutter = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState(0);
  const [away, setAway] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = story.current?.getBoundingClientRect();
      if (!box) return;
      const screens = -box.top / innerHeight;
      const lift = Math.min(1, Math.max(0, screens / 0.9));
      if (shutter.current) {
        shutter.current.style.transform = `translate3d(0, ${-lift * 101}%, 0)`;
        shutter.current.inert = lift > 0.6;
      }
      setScene(Math.min(SCENES.length - 1, Math.max(0, Math.floor(screens - 0.55))));
      setAway(box.bottom < 0);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", queue); removeEventListener("resize", queue); };
  }, []);

  const now = SCENES[scene];
  return (
    <main className="land">
      <div ref={story} className="story">
        <div className="sticky">
          <div className="scene"><Twin stacks={now.stacks} hasBill={now.hasBill} focus={now.focus} paused={away} /></div>
          <div key={scene} className="caption"><h2>{now.title}</h2><p>{now.text}</p></div>
          <div ref={shutter} className="shutter">
            <div className="paint">
              <h1><span lang="hi">माल मिलाओ</span></h1>
              <p className="tagline">Maal gino, bill dikhao.</p>
              <p className="what">Count a delivery aloud, photograph the bill, and hear what does not match before you pay.</p>
              <div className="cta"><Link href="/dukaan" className="sign">Dukaan kholo</Link><a href="#kaise" className="pull" onClick={(e) => { e.preventDefault(); scrollTo({ top: innerHeight * 1.7, behavior: "smooth" }); }}>Shutter uthao ↑</a></div>
            </div>
            <div className="handle" aria-hidden />
          </div>
        </div>
      </div>

      <section id="kaise" className="bill-section">
        <div className="paper">
          <header><b>GUPTA AGENCY</b><span>Sample bill GA-1207</span></header>
          <table><thead><tr><th>Maal</th><th>Bill</th><th>Gina</th><th>Rate</th><th>Pichhla</th></tr></thead><tbody>
            <tr className="hit"><td>Surf 1kg</td><td>20</td><td>18</td><td>125</td><td>120</td></tr>
            <tr><td>Maggi 70g</td><td>40</td><td>40</td><td>12</td><td>12</td></tr>
            <tr><td>Parle-G 80g</td><td>24</td><td>24</td><td>9</td><td>9</td></tr>
          </tbody></table>
          <footer><span>Bill <s>₹3,196</s></span><b>Jo maal aaya ₹2,946</b></footer>
        </div>
        <div className="reading">
          <h2>Bill ka jod sahi ho sakta hai, phir bhi maal kam.</h2>
          <p>A bill can add up perfectly and still charge for packets that never came. Only a count can catch that, so Maal Milao puts three things side by side: what you counted, what the bill says, and what you paid last time.</p>
          <p className="ask-line">“Bhaiya, Surf 2 kam hain. 2 packet de dijiye, ya bill ₹2,946 ka kar dijiye.”</p>
          <p>It gives you one polite sentence to say. It never calls anyone a cheat.</p>
        </div>
      </section>

      <section className="rules">
        <h2>Jo nahi pata, woh poochta hai.</h2>
        <dl>
          <div><dt>“Maggi do box”</dt><dd>It turns boxes into packets. If it does not know the box size, it asks.</dd></div>
          <div><dt>“10 + 1 free”</dt><dd>It checks that the free packet came too, not only the ones you paid for.</dd></div>
          <div><dt>Dhundhla number</dt><dd>A number it cannot read stays blank. It will not give you a total until you fill it.</dd></div>
          <div><dt>Pehle ginti</dt><dd>The bill’s numbers stay hidden until you finish counting, so they cannot sway you.</dd></div>
        </dl>
      </section>

      <section className="loop">
        <h2>Haan bolte hi, bahi likh jaati hai.</h2>
        <ol>
          <li><b>Maal aaya</b><p>Checked goods go straight into the shop’s book, with who brought them and at what rate.</p></li>
          <li><b>Kitna dena hai?</b><p>Ask aloud. The answer comes with the bill it was read from.</p></li>
          <li><b>Grahak bola</b><p>A customer scans the QR and says the packet was torn. No name asked.</p></li>
          <li><b>Agli delivery</b><p>When that item comes again, you hear what the customer said, before you pay.</p></li>
        </ol>
        <Link href="/bahi" className="sign">Bahi kholo</Link>
      </section>

      <section className="close">
        <h2 lang="hi">दुकान खुली है</h2>
        <p>No sign-up. Try it with the sample delivery, or with your own voice.</p>
        <Link href="/dukaan" className="sign">Dukaan kholo</Link>
        <small>Built for Hack4Hack Code Clash 2026. The shop, supplier and prices shown are samples. The AI listens and reads; ordinary code does every sum. It can mishear, so please check before paying.</small>
      </section>
    </main>
  );
}
