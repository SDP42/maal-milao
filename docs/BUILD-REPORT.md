# Maal Milao: build report

This is the team's living record. It is updated with every feature: what was built, why, how it was tested, and what is real or mocked.

**Status:** coding started after 10:00 AM on 24 December 2026. Section 12 shows what is real right now.

## 1. The problem

> A kirana owner who takes deliveries alone struggles to check the supplier's bill while customers wait, which can cost them money on missing goods and quiet price rises.

**Not proven yet:** how often this happens and what it costs. Three shop visits are planned for 24 December. Add only real answers to section 11.

## 2. The core flow

This flow must work before anything else is added.

1. **Gino:** the owner counts the goods aloud.
2. **Dikhao:** the owner photographs the bill.
3. **Suno:** the app says what does not match.
4. **Haan:** the owner agrees, and the record is saved.

## 3. Features

The delivery check is the core. Everything else uses or feeds the same shop book.

| Screen | Feature | Who uses it |
|---|---|---|
| `/dukaan` | Spoken count, bill photo, check against the bill and the last rate, box and free-pack checks, polite line for the supplier | Owner |
| `/aaj` | **Munshi**, a voice that stays open: questions, sales, credit, shelf counts, undo | Owner |
| `/aaj` | Sales, customer credit, supplier dues, shelf and forecast, order list, cash tally, supplier call | Owner |
| `/aaj` | **Profit** per piece and per day, **expiry** dates with an estimate of what will be left, **customer orders**, **day report** read aloud | Owner |
| `/bahi` | Every bill with its proof, supplier record, customer comments, QR code | Owner |
| `/gino` | Count only. No rates and no bill are shown | Helper |
| `/bolo` | Order goods by voice, with a name to call out. Or say what was missing or spoiled, with no name. Never a number, address or payment | Customer |
| `/parchi` | See the mismatch and answer it | Supplier |

**How the parts connect:** a customer's complaint about torn packets is shown when that supplier next delivers. A helper's count waits for the owner's approval. A forecast becomes an order, and the order becomes a WhatsApp message or a call.

**How profit is worked out:** selling price minus the rate on the last bill before that sale. Rent, electricity and wages are left out, and the screen says so. An item with no bill is named, never guessed. When a new bill raises a rate, the delivery screen shows what the shop now earns on one piece.

**How expiry risk is worked out:** pieces on the shelf minus what the forecast expects to sell by that date, with the older lot sold first. A date with only a month counts as the last day of that month. The owner types the date or says it; the app does not read it off the packet. The risk inherits the forecast's limit: it learned from made-up sales.

**Customer orders:** an order becomes a sale only when the owner hands over the goods and presses cash, UPI or credit. The shop's price is used, and an item without a price is marked for the owner to add.

## 4. The assistant

1. **Ears.** The phone listens for loudness and cuts out one sentence at a time. Speaking over the assistant stops it.
2. **Was it meant for me?** After an answer it stays in conversation for 20 seconds. After that it needs its name, "Munshi". Other talk is ignored.
3. **On the phone first.** A softmax classifier over letter groups handles common questions. If it is under 62% sure, or a name is unknown, it passes the question on.
4. **Lookups.** Gemini may pick from 24 fixed tools for up to three rounds. It never sees the whole book, only what a tool returned.
5. **Check.** Every number in the answer must appear in a tool result or in the question. If not, the tool's own sentence is used.
6. **Write.** Sales, credit and shelf changes are repeated back and wait for "haan". "Haan" and "nahi" are read by fixed rules, not a model.

**With no internet**, typed questions still work through plain rules. Speech does not.

## 5. The forecast

Four models are trained on the phone in about 0.2 seconds: last week repeated, weekday average, ridge regression, and a small neural network. They compete on three earlier fortnights. The winner is then scored on 21 later days it never saw.

**Result on 20 simulated shops that were not used while building it:**

| Method | Error in weekly sales |
|---|---|
| Last week repeated (simple baseline) | 16.5% |
| **Our automatic choice** | **14.4%** |
| Weekday average, always | 14.2% |
| Ridge regression, always | 14.4% |
| Neural network, always | 15.1% |

- The gain over the baseline is about two points. The neural network does not beat a simple average, so it is rarely chosen.
- The error for a single day is 27%. The order list uses an upper estimate, which covered real sales 88.8% of the time.
- **The sales history is made up.** These scores show the method works on that data. They say nothing yet about a real shop.

## 6. Languages

| Part | Languages |
|---|---|
| Hears (as Sarvam states; we tested Hindi only) | Hindi, Hinglish, English and the other 21 scheduled languages |
| Speaks | 11: Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu |
| Shows on screen | All of the above, on the Munshi, delivery, customer and helper screens |

Hindi sentences come from fixed patterns such as "{supplier} को {amount} रुपये देने हैं". Each pattern is translated ahead of time from an English meaning written by hand. Names and amounts are filled in afterwards, so translation never touches a number.

A line is dropped if it loses a blank, uses the wrong script or adds a figure. A second model then reads each line for reversed meaning. The app shows Hinglish where a line was dropped. **No native speaker has read them yet.** The first attempt was thrown away because it reversed who owed whom.

`/bahi`, `/parchi` and the landing page are not translated.

## 7. Design, structure and phone calls

**Design:** one 3D lane with one shop, which stays alive between pages. Each page is a different place to stand. On the Munshi screen it is dusk, and the camera moves to the shelf being discussed. The ring round the microphone is a clock of recent sound. Green means matched, marigold is the voice, and red is only a mismatch. Weak phones get a still picture.

**Structure:** Next.js and TypeScript, Three.js, tested code for all sums in `src/lib`, and server routes that hold the keys. The shop's book is saved in the browser. Customer comments, helper counts and supplier answers go through the server, ready for Supabase.

**Phone calls:** built for an ElevenLabs agent with an Exotel or Twilio number. No number is connected, so the screen runs a rehearsal and says so. See [the setup steps](PHONE-SETUP.md).

## 8. Privacy and safety

- No real Aadhaar, bank details or OTPs, as the event rules require.
- Sample shop and sample bills only. Real bills stay out of the public repository.
- Keys stay on the server and in ignored environment files.
- Audio is not kept after it becomes text.

- While the microphone is open, each spoken sentence goes to Sarvam to become text, including talk between customers. The screen says so. The microphone closes after four quiet minutes.
- Customer comments have phone numbers removed.

## 9. Left to do

Live link on Vercel, Supabase, phone number, native-speaker check, tests on real phones, owner visits, video.

## 10. Test results

**Automatic tests:** 139 pass (`npm test`). They cover counts, matching, sums, dues, sales, credit, profit, expiry, orders, the day report, the forecast, every spoken line in every language, the assistant's limits, "haan" and "nahi", and cutting speech into sentences.

**Choosing the right lookup:** 30 of 30 on our own labelled questions, median 1.35 s (`scripts/agent-eval.mjs`). We wrote both the questions and the instructions, so expect less from real owners. An earlier run scored 20 of 30, because the free model quota ran out.

**On-phone classifier:** it answered 17 of 38 unseen questions itself and got none wrong. The rest went to the larger model.

**Hands-free conversation**, in the browser with a computer voice, one try each:

| Said | Result | Time after speaking |
|---|---|---|
| "Munshi, aaj ki bikri kitni hui?" | Correct, while interrupting its own greeting | 1.3 s |
| "Do Maggi aur ek Surf becha" | ₹168 repeated back, not yet written | 2.6 s |
| "Haan, likh do" | Written | 1.2 s |
| Talk about a birthday | Ignored | |

**New features, tried in the browser at phone size:** a customer ordered two Maggi and one Surf, the owner's screen showed ₹168, and the sale was written only on "Cash". The day's profit showed ₹24 (₹20 on Surf, ₹2 on each Maggi). On the sample delivery, Surf's rate rose from ₹120 to ₹125 and the note said profit fell from ₹20 to ₹15 a piece.

**Bill reading:** 3 of 3 lines and the total correct on our clean printed sample, in 3.8 s.

**Not tested:** a real person's voice, shop noise, a photographed paper bill, a cheap Android phone, an iPhone, a real phone call.

**Known limit:** the free Gemini quota can run out. The assistant then uses its word rules, and bill reading fails with a message.

## 11. Owner proof

None yet. Use the answers from `Shop-Visit-Sheet.pdf`.

## 12. Real or mocked

| Part | State |
|---|---|
| Spoken count, bill reading, spoken result | Real |
| Matching, sums, rate comparison | Real, in tested code |
| Munshi, sales, credit, cash, order list, profit, day report | Real |
| Expiry risk | Real sums, on a forecast from made-up sales |
| 3D shop and scale | Real, drawn from the book. Not a live camera |
| Forecast models | Real, but trained on made-up sales |
| Shop, supplier, items, past bills, comments | Sample data |
| Saving | Real, but only in this phone's browser |
| Helper counts, customer comments, supplier answers | Work, but are lost when the server restarts, until Supabase is connected |
| Supplier phone call | Code written, never run. Rehearsal only |

## 13. Decisions

| Date and time | Decision | Reason |
|---|---|---|
| 24 Dec, morning | Lead with count against bill | Khata apps are crowded and overlap with our earlier project, Galla |
| 24 Dec, 9:36 AM | No code before 10:00 AM, including uncommitted code | Event rule 6 and the "not allowed" list; disqualification is final |
| 24 Dec, 10:15 AM | Next: incoming stock, bill dues and customer feedback, all linked to a checked delivery | The team wants a complete loop. They must feed the main flow, not become separate apps |
| 24 Dec, 10:20 AM | The seven-feature limit was lifted to cover the whole shop | The team wants one complete tool. The delivery check stays first in the demo |
| 24 Dec, about 11 AM | Translate fixed patterns ahead of time, not live | Live translation timed out, and could change an amount |
| 24 Dec, 9:40 AM | 3D must show real delivery data | Decoration alone would slow cheap phones |

## 14. Commit rules

- Small commits, each one a real change, made when the work is done.
- Real times only. Never backdate or change a commit time.
- No AI co-author line, as the team prefers. The event allows AI coding assistants. If a judge asks, say openly that one was used.
- No code copied from Galla.
| 24 Dec, 11:15 AM | Added profit, expiry, customer orders and a day report before going live | The team chose more features first. Each one reads the same book as the delivery check |
| 24 Dec, 11:20 AM | Review translations in batches of 45 with two models | One model given 300 lines at once rejected 281 correct Hindi lines |
