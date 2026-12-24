import type { Free, Shot } from "@/components/world/store";

export type Tongue = "en" | "hi";
export type Words = Record<Tongue, string>;
export type Seat = "owner" | "helper" | "supplier" | "customer";
/** A pretend hand: it says words into a box on the page, presses a button, or picks a language. */
export type Act = { speak: string; into: string; voice: string } | { press: string } | { lang: "ta-IN" | "hinglish" };
/** What stands beside the lane in the parts that are not on an app screen. */
export type Board = "unread" | "night" | "split" | "honest" | "end";
export interface Beat {
  id: string;
  /** An app screen. Without it the story stands in the lane. */
  go?: "/dukaan" | "/aaj" | "/aage" | "/dashboard" | "parchi" | "gino" | "bolo";
  scene?: { shot: Shot; free: Free; board?: Board };
  seat?: Seat;
  /** Done first, on the real page. */
  acts?: Act[];
  /** What the light falls on, once it is there. */
  spot?: string;
  say: Words;
  /** Small print under the words. */
  note?: Words;
}
export interface Chapter { id: string; title: Words; line: Words; beats: Beat[] }

export const SEATS: Record<Seat, Words> = {
  owner: { en: "The owner’s phone", hi: "मालिक का फ़ोन" }, helper: { en: "The helper’s phone", hi: "हेल्पर का फ़ोन" },
  supplier: { en: "The supplier’s phone", hi: "सप्लायर का फ़ोन" }, customer: { en: "A customer’s phone", hi: "ग्राहक का फ़ोन" },
};

export const CHAPTERS: Chapter[] = [
  {
    id: "bill", title: { en: "The unread bill", hi: "बिना पढ़ा बिल" }, line: { en: "The problem", hi: "परेशानी क्या है" },
    beats: [
      { id: "1a", scene: { shot: "tempo", free: "all" }, say: { en: "The tempo comes when the shop is full. Eighty-four packets on the bill, customers waiting, and a driver who wants a signature.", hi: "टेम्पो तभी आता है जब दुकान भरी हो। बिल में चौरासी पैकेट, ग्राहक खड़े हैं, और ड्राइवर को दस्तख़त चाहिए।" } },
      { id: "1b", scene: { shot: "bill", free: "left", board: "unread" }, say: { en: "So the bill gets signed unread. Two packets of Surf never came, and the rate went up by five rupees.", hi: "तो बिल बिना पढ़े साइन हो जाता है। सर्फ के दो पैकेट आए ही नहीं, और रेट पाँच रुपये बढ़ गया।" } },
      { id: "1c", scene: { shot: "night", free: "left", board: "night" }, say: { en: "By evening the money is gone and nobody knows why. On this one bill, that is two hundred and fifty rupees.", hi: "शाम तक पैसा जा चुका है, और किसी को पता नहीं क्यों। सिर्फ़ इस एक बिल में, ढाई सौ रुपये।" } },
    ],
  },
  {
    id: "count", title: { en: "Count it aloud", hi: "बोलकर गिनो" }, line: { en: "One delivery, checked by voice", hi: "एक डिलीवरी, आवाज़ से जाँची" },
    beats: [
      { id: "2a", go: "/dukaan", seat: "owner", spot: ".sheet .voice", say: { en: "Maal Milao checks before the money goes. The owner taps once, and then just talks.", hi: "माल मिलाओ पैसे देने से पहले जाँचता है। मालिक एक बार दबाता है, फिर बस बोलता है।" } },
      { id: "2b", go: "/dukaan", seat: "owner", acts: [{ speak: "सर्फ 18, मैगी 40, पारले जी 24", into: ".sheet form.type", voice: "o1" }], spot: ".sheet .count-list", say: { en: "Every number is said back, so a wrong one is heard at once.", hi: "हर गिनती वापस सुनाई जाती है, ताकि ग़लती तुरंत पकड़ी जाए।" } },
      { id: "2c", go: "/dukaan", seat: "owner", acts: [{ press: ".sheet .count-list + .btn.main" }, { press: ".sheet .block > .link" }], spot: ".verdict", say: { en: "AI reads the bill from its photo. Ordinary code compares it with the count, and Munshi says stop.", hi: "एआई फ़ोटो से बिल पढ़ता है। सादा कोड उसे गिनती से मिलाता है, और मुंशी कहती है, रुकिए।" }, note: { en: "This sample bill was read by the AI earlier. The story shows that saved reading.", hi: "यह नमूना बिल एआई ने पहले पढ़ा था। कहानी वही सहेजी हुई रीडिंग दिखाती है।" } },
      { id: "2d", go: "/dukaan", seat: "owner", spot: ".sheet .sum", say: { en: "Pay only for what came. Two thousand nine hundred and forty-six, not three thousand one hundred and ninety-six.", hi: "जो आया, उसी के पैसे। तीन हज़ार एक सौ छियानवे नहीं, दो हज़ार नौ सौ छियालीस।" } },
      { id: "2e", go: "/dukaan", seat: "owner", acts: [{ press: ".sheet blockquote .btn" }], spot: ".sheet blockquote", say: { en: "She even tells the driver, politely, so the owner does not have to argue.", hi: "ड्राइवर को भी वही प्यार से बताती है, मालिक को बहस नहीं करनी पड़ती।" } },
      { id: "2f", go: "/dukaan", seat: "owner", acts: [{ press: ".sheet .result > .btn.main" }], spot: ".sheet .saved", say: { en: "A delivery is written only after the owner says yes.", hi: "डिलीवरी तभी लिखी जाती है जब मालिक हाँ कहे।" } },
    ],
  },
  {
    id: "people", title: { en: "Three more people", hi: "तीन और लोग" }, line: { en: "Each on their own phone", hi: "हर एक अपने फ़ोन पर" },
    beats: [
      { id: "3a", go: "parchi", seat: "supplier", spot: ".sheet .block, .sheet", say: { en: "The supplier opens a link that shows only the difference, and answers with one tap.", hi: "सप्लायर एक लिंक खोलता है। उसमें सिर्फ़ फ़र्क दिखता है, और जवाब एक टैप में।" } },
      { id: "3b", go: "gino", seat: "helper", spot: ".sheet .voice, .sheet", say: { en: "A helper can count too. The bill and the prices never appear on this phone.", hi: "हेल्पर भी गिन सकता है। इस फ़ोन पर बिल और दाम कभी नहीं दिखते।" } },
      { id: "3c", go: "bolo", seat: "customer", spot: ".sheet .voice, .sheet", say: { en: "A customer scans a code at the counter, and says what was torn, stale or missing.", hi: "ग्राहक काउंटर का कोड स्कैन करके बताता है, क्या फटा था, क्या पुराना था, क्या नहीं मिला।" } },
    ],
  },
  {
    id: "day", title: { en: "All day long", hi: "पूरा दिन" }, line: { en: "Munshi keeps the book", hi: "मुंशी खाता लिखती है" },
    beats: [
      { id: "4a", go: "/aaj", seat: "owner", spot: ".munshi .halo", say: { en: "For the rest of the day, Munshi keeps the shop’s book. Nobody has to type.", hi: "बाकी दिन मुंशी दुकान का खाता रखती है। किसी को टाइप नहीं करना पड़ता।" } },
      { id: "4b", go: "/aaj", seat: "owner", acts: [{ speak: "एक मैगी", into: ".munshi form.ask", voice: "o6" }], spot: ".munshi .reply", say: { en: "One Maggi. The sale is written, and the shelf drops by one.", hi: "एक मैगी। बिक्री लिख गई, और शेल्फ से एक घट गया।" } },
      { id: "4c", go: "/aaj", seat: "owner", acts: [{ speak: "रमेश को 50 रुपये उधार", into: ".munshi form.ask", voice: "o8" }], spot: ".munshi .reply", say: { en: "Credit is different. She asks first, and waits for a yes.", hi: "उधार अलग है। वह पहले पूछती है, और हाँ का इंतज़ार करती है।" } },
      { id: "4d", go: "/aaj", seat: "owner", acts: [{ speak: "हाँ", into: ".munshi form.ask", voice: "o9" }, { lang: "ta-IN" }], spot: ".munshi .tiles, .munshi .reply", say: { en: "And if the owner speaks Tamil, the whole app turns to Tamil by itself.", hi: "और मालिक तमिल बोले, तो पूरा ऐप ख़ुद तमिल हो जाता है।" }, note: { en: "Shown here without a real speaker. Other languages need internet.", hi: "यहाँ बिना असली बोलने वाले के दिखाया है। बाकी भाषाओं को इंटरनेट चाहिए।" } },
    ],
  },
  {
    id: "ahead", title: { en: "What comes next", hi: "आगे क्या" }, line: { en: "Tomorrow’s order, before it is late", hi: "कल का ऑर्डर, समय से पहले" },
    beats: [
      { id: "5a", go: "/aaj", seat: "owner", acts: [{ speak: "मुंशी, फोरकास्ट दिखाओ", into: ".munshi form.ask", voice: "o7" }, { press: ".dock-tour .link:last-child" }], spot: "[data-said]", say: { en: "Ask for the forecast. She opens the page, and shows the part she means.", hi: "फोरकास्ट माँगिए। वह पन्ना खोलती है, और वही हिस्सा दिखाती है।" } },
      { id: "5b", go: "/dashboard", seat: "owner", acts: [{ press: ".dock-x" }], spot: ".kpis", say: { en: "The whole month sits on one page: sales, profit, and what was caught before paying.", hi: "पूरा महीना एक पन्ने पर। बिक्री, मुनाफ़ा, और पैसे देने से पहले क्या पकड़ा गया।" } },
    ],
  },
  {
    id: "trust", title: { en: "Can you trust it?", hi: "क्या भरोसा करें?" }, line: { en: "What the AI does, and what we don’t know", hi: "एआई क्या करता है, और हमें क्या नहीं पता" },
    beats: [
      { id: "6a", scene: { shot: "scale", free: "left", board: "split" }, say: { en: "The AI hears, reads, and picks what to look up. It never does the sums. Ordinary code does, the same way every time.", hi: "एआई सुनता है, पढ़ता है, और चुनता है कि क्या देखना है। हिसाब वह कभी नहीं करता। हिसाब सादा कोड करता है, हर बार एक जैसा।" } },
      { id: "6b", scene: { shot: "shelves", free: "left", board: "honest" }, say: { en: "Here is what we don’t know yet. No real shop has used it, and we tested it with computer voices, not people.", hi: "जो हमें अभी नहीं पता, वह भी सुनिए। किसी असली दुकान ने इसे नहीं चलाया, और हमने इसे कंप्यूटर की आवाज़ों से जाँचा है, लोगों से नहीं।" } },
      { id: "6c", scene: { shot: "lane", free: "right", board: "end" }, say: { en: "Count it before you pay for it. The shop is open. Try it yourself.", hi: "पैसे देने से पहले, माल मिलाओ। दुकान खुली है, ख़ुद आज़माइए।" } },
    ],
  },
];
