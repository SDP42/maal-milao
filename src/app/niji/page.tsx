import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy | Maal Milao" };

const ROWS: [string, string, string][] = [
  ["आपकी आवाज़", "Your voice", "Sent to Sarvam or Google to become words, unless your phone hears it by itself. We do not save it."],
  ["बिल की फ़ोटो", "Bill photo", "Sent to Google to be read. Our server does not save it. A small copy stays on your phone as proof."],
  ["मुंशी से सवाल", "Questions to Munshi", "Words your phone cannot answer go to Google, with only the figures needed."],
  ["दुकान का खाता", "The shop's book", "Stays on your phone, with customer names and credit. We cannot see it."],
  ["ग्राहक, हेल्पर और सप्लायर के संदेश", "Messages from customers, helpers and suppliers", "Kept on our server in Mumbai so that your phone can fetch them. Long numbers are removed from comments."],
];
/** What happens to people's data, in two languages and plain words. */
export default function Privacy() {
  return (
    <main className="notice">
      <Link href="/aaj" className="brand" lang="hi">माल मिलाओ</Link>
      <h1><span lang="hi">आपकी जानकारी कहाँ जाती है</span> Where your data goes</h1>
      <dl>{ROWS.map(([hi, en, what]) => <div key={en}><dt><span lang="hi">{hi}</span> {en}</dt><dd>{what}</dd></div>)}</dl>
      <h2><span lang="hi">आपके हाथ में</span> What you control</h2>
      <ul>
        <li>The microphone and camera open only when you allow them. The microphone closes after four quiet minutes.</li>
        <li>In the <b>Awaaz</b> menu you can take a copy of your shop, bring it back, or erase it from this phone.</li>
        <li>Tell people at the counter when the microphone is on.</li>
      </ul>
      <h2><span lang="hi">अभी बाकी है</span> Not ready yet</h2>
      <p>This is a hackathon project, not a finished service. Messages on our server have no end date yet, and there is no button to erase them. The free AI plans we use may let Google learn from what is sent. Please do not enter Aadhaar numbers, bank details or OTPs.</p>
      <p><span lang="hi">शिकायत या सवाल:</span> Complaints and questions: <a href="https://github.com/SDP42/maal-milao/issues">write to the team on GitHub</a>. That page is public, so leave out private details.</p>
    </main>
  );
}
