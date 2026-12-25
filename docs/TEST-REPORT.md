# Test report

What we checked, how, and what we have not checked. Last run: 25 December 2026, night.

## Automatic tests

`npm test` runs 663 tests in 32 files. All pass. They need no keys and call no AI.

| Area | What must hold |
|---|---|
| Counting and matching | Spoken Hindi and English numbers, item names, boxes and packets |
| Bill against count | Missing goods, extra goods, rate changes, free packs, totals |
| Loose goods | Kilos are compared with kilos and litres with litres, never with packets |
| The salesman's promise | His rate and free goods against the bill. A number that could be a rate or a count is asked, not guessed |
| One packet | Every common way an Indian packet prints a date. With only a month, the answer is never too late |
| Goods handed back | "Torn" is said only when the owner said it. The named item is the one handed back |
| Claims | Last date from the supplier's days, old dues taken off once, the photo removed when settled |
| A half-done delivery | It comes back after the page is closed, and is gone after saving |
| The supplier's language | He is spoken to in his, the owner's screen stays in the owner's |
| The book | Sales, stock, credit, dues, profit, expiry, undo |
| Forecast | Never uses the days it is tested on |
| Munshi | Never states a figure that no lookup returned. Asks before writing |
| "Haan" and "nahi" | Read by fixed rules |
| Languages | Same figures in every language, right letters, and when to change language |
| Story mode | Spoken figures match the engine, every line has a voice, and the owner's book is not touched |
| Copy and erase | A copy comes back exactly. Erasing one shop leaves the others |
| Speech cutting | One sentence at a time, long speech in parts |

The code also passes the TypeScript and ESLint checks with no errors.

## By hand, in a browser

| What | Result |
|---|---|
| Whole delivery check by voice: count, "ginti poori", photo, result | Worked. The voice was computer-made and the camera saw our sample bill |
| One sale by voice, then the forecast read aloud | Worked |
| Tamil question, Tamil answer, back to Hinglish | Worked |
| Questions typed in 11 languages | Several were answered in Hinglish. Fixed, see [LANGUAGES.md](LANGUAGES.md) |
| **Speaking with the server switched off**, two computer voices | "Ek Maggi" was written, "wapas lo" undid it. Both voices did a whole delivery check, from the count to "haan", with the saved sample bill. "Forecast dikhao" opened the page and read it aloud. "Aaj ki bikri kitni hui?" was unclear at first, and was answered after a fix |
| Our hearing model in the built app, 8 test clips | Same words as in our own tests, about 0.4 seconds each |
| Laptop, tablet and phone sizes | Checked in the browser only |
| Supabase without the right key | Refused |
| ElevenLabs agent, 14 saved tests | 13 passed |

**On 25 December**, at phone size in the browser, with typed words and saved readings, so that the free AI limit was kept for the live site:

| What | Result |
|---|---|
| "Gupta ne Surf 118 bola", then the sample bill at ₹125 | It said the bill was above the agreed rate. At the agreed rate the goods come to ₹2,820 |
| Sample grain bill: sugar and flour by weight | ₹10,316 became ₹10,232 |
| "Surf 18, do phate hue", with ₹240 still owed from before | ₹3,196 became ₹2,696, and ₹2,456 after "pehle ka ghata do" |
| Sample packet of Parle-G | Good until 30 December. 130 on the shelf and 24 new, about 93 will sell. It offered to hand back 24 |
| The same packet read once by the live AI | Name, weight, MRP and both dates right, in 4.1 seconds |
| "Supplier ko Tamil mein bolo", and Gujarati | The polite line changed language, the owner's screen did not |
| The supplier's page on a phone that had never opened the app | It opened in the supplier's language |
| A claim with a photo | Saved, shown with its last date, and handed to the phone's share sheet with the message |
| A customer's order: "do Maggi, aadha kilo cheeni, ek box rusk" | 2 pieces, half a kilo and 1 box reached the shop |
| Story mode, chapter 2, after all these changes | Ran to the end with no error |

## Faults found by testing, and fixed

| Fault | Fix |
|---|---|
| The hearing model was refused when a device could not store it | It is used anyway, and stored after it has fully arrived |
| The answer to a Tamil question came in Hinglish | The AI must give the owner's language. Otherwise our own translated line is used |
| "Aaj ki kul bikri" went to the larger AI three times | The phone now knows it |
| Two screens were missing without internet | They are now stored on the first visit |
| "पारलेजी" as one word was not matched to "पारले जी" | Names are now compared without spaces too |
| Without internet, opening another screen by voice restarted the app and switched the microphone off | Each screen's data is now kept on the phone too |
| Without internet, a well-heard count was refused as not clear enough | It is now read back, and waits for "haan" |
| Translation reversed who owed whom | Fixed patterns, checked one by one |
| "Maggi wapas kar do" handed back 2, because "do" is also "two" | A request is no longer read as a number. It asks how many |
| "2 Surf wapas kar do" handed back Parle-G, because its packet was shown last | The item that is named wins |
| The app told the supplier that goods were spoiled when the owner only wanted to return them | "Kharab" is used only when the owner says so |
| "Haan abhi likh do" did not save | It does now |
| A customer's "aadha kilo" reached the shop as 1 piece | The weight is kept |
| 18 new translations had a letter from another script inside a word | Removed, and the translation script now refuses them |
| On a phone, the rate "125" was cut off in its box | The box has more room |

## Not tested

- A real person's voice, or a noisy shop
- A real shop's bill, or a handwritten one
- A real packet, or a real torn one
- A promise checked against a real supplier's bill
- Any real phone or tablet
- A real phone call to a supplier
- Use by a real shopkeeper
