# Maal Milao: build report

This is the team's living record. It is updated with every feature: what was built, why, how it was tested, and what is real or mocked.

**Status:** coding started after 10:00 AM on 24 December 2026. The first version was handed in on 25 December. The checks marked *new* below were added that evening, as later changes were allowed. Section 12 shows what is real right now.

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
| `/dukaan` *new* | Loose goods by weight, the salesman's promise, one packet's date, torn goods, old dues taken off, and the supplier's own language | Owner |
| `/aaj` | **Munshi**, a voice that stays open: questions, sales, credit, shelf counts, undo | Owner |
| `/aaj` | Sales, customer credit, supplier dues, shelf and forecast, order list, cash tally, supplier call | Owner |
| `/aaj` | **Profit** per piece and per day, **expiry** dates with an estimate of what will be left, **customer orders**, **day report** read aloud | Owner |
| `/aaj` | **Nine spoken jobs**: morning start, make the order, credit reminders, save old stock, prepare for a delivery, festival preparation, money plan, stop losses, close the shop. Each step is shown and read out | Owner |
| `/aage` | **What to do now, and what is coming**: 19 tools in six sections, listed below | Owner |
| `/shuru` | **Set up your own shop by talking**, or from a photo of an old bill | Any shopkeeper |
| `/dashboard` | **Sales, profit, mistakes caught, supplier record and credit age** for 7, 30 or 90 days, with an Excel file | Owner |
| `/bahi` | Every bill with its proof, supplier record, customer comments, QR code | Owner |
| `/gino` | Count only. No rates and no bill are shown | Helper |
| `/bolo` | Order goods by voice, with a name to call out. Or say what was missing or spoiled, with no name. Never a number, address or payment | Customer |
| `/parchi` | See the mismatch and answer it | Supplier |

**Aage, the look-ahead page** (24 December, afternoon). "Prediction" says what may happen. "Advice" says what to do about it.

| Section | Prediction | Advice and automation |
|---|---|---|
| Today | Lost sales if nothing is ordered | One ranked list, rupees beside each line, each marked "estimate" or "from your book". "Munshi kare" starts the whole job |
| Festivals | 30 days of sales, with the festival part shown apart. 183 events up to December 2027: seven faiths, state days, seasons, cricket | What to order and the last date to order. Goods people buy that the shop does not keep |
| Money | Cash for 14 days, including restocking | Best order for a given budget. Whom to pay first. UPI payments not yet confirmed |
| Goods | Days of stock lying on the shelf | Is a scheme worth taking. What a price rise can bear. Milk and bread for tomorrow. Five items to count today. Expiry and damage claims. Smaller packets at the same price. What to sell first in a power cut |
| Customers | Regulars who stopped coming | Whether to give new credit, by a rule the owner can read |
| Papers | Licence and scale dates coming up | A record of sales to show a bank |

**The new checks before paying** (25 December, evening). Each one uses the shop's own book, and each can be done by voice.

| Check | How it works | What it cannot do |
|---|---|---|
| **Loose goods** | "Cheeni pachaas kilo". Kilos are compared with kilos and litres with litres | It does not weigh anything. The owner reads the scale |
| **The salesman's promise** | "Gupta ne Surf 118 bola, 10 par 1 free" is noted. His next bill is compared with it. A ready message asks him to write "haan" | The note alone is not proof |
| **One packet** | The AI copies what is printed: name, weight, MRP, dates. Our code works out the last day, and how many will sell before it. It also says when the MRP is lower than the shop's price, or a packet got smaller | One packet does not speak for the whole box. The sales are an estimate |
| **Torn goods** | "Surf 18, do phate hue" keeps the count at 18 and takes 2 off the bill | The owner decides what is torn. No photo is judged by AI |
| **Old dues** | What this supplier still owes is shown before paying. "Pehle ka ghata do" takes it off | It knows only what the owner wrote down |
| **Claims** | A small photo, the day the goods came, and a last date from the days that supplier allows. *Photo ke saath bhejo* opens the phone's share screen | It never sends anything itself |
| **His language** | "Supplier ko Tamil mein bolo". The owner's screen stays as it is, and the supplier's page opens in his language | Machine translation, not read by a native speaker |
| **A half-done delivery** | The count, the bill and the notes come back after the page is closed | Only on the same phone |

Customers can now also order by weight or box: "aadha kilo cheeni, ek box rusk".

**Munshi on the phone** (`/aaj`, "Munshi phone kare"). Say "Gupta Agency ko phone karke order do". She lists who to call, asks "shuru karoon?", and after "haan" the talk is shown live: who is speaking, each sentence, and the answer, day and rate as she notes them.

| She can | She finds out |
|---|---|
| Give an order, ask for an expiry or damage claim | Yes or no, and by when |
| Ask when the delivery comes, ask for more time to pay | A day |
| Ask every supplier the rate of one item, ask for a lower rate | A rate. She names the lowest |
| Say an order is ready, remind about credit, invite an old customer back | A day, or yes or no |

- **Three ways.** *Sample*: the app speaks both sides. *You answer*: someone in the room plays the supplier, by voice. *Real*: the owner calls from another phone and keeps it on speaker, so no phone number is needed. The first two are marked as a demo on screen and write nothing.
- **Reading a reply.** Rules on the phone read days ("parso", "28 tareekh", "do din"), rates, yes and no. If they fail, Gemini reads it, and that reading is repeated back before it counts. After two misses she hands over to the owner.
- **Afterwards.** A real talk is written only after "haan". An accepted claim is marked as asked. When a promised day comes, the Aage page brings it back.
- **Rules she follows.** She says first that she is an AI. She never agrees to a price or a payment. She asks who is speaking before mentioning credit. Customers are called only from 8 AM to 7 PM, reminded once in three days, and never again after they say not to call.

**Limits we chose:** the app never names anyone for missing goods, never gives a credit score, never says food is safe, never suggests a price above MRP, and never pays or sends anything itself.

**How the parts connect:** a customer's complaint about torn packets is shown when that supplier next delivers. A helper's count waits for the owner's approval. A forecast becomes an order, and the order becomes a WhatsApp message or a call.

**How profit is worked out:** selling price minus the rate on the last bill before that sale. Rent, electricity and wages are left out, and the screen says so. An item with no bill is named, never guessed. When a new bill raises a rate, the delivery screen shows what the shop now earns on one piece.

**How expiry risk is worked out:** pieces on the shelf minus what the forecast expects to sell by that date, with the older lot sold first. A date with only a month counts as the last day of that month. The owner types the date, says it, or shows one packet to the camera. The risk inherits the forecast's limit: it learned from made-up sales.

**Customer orders:** an order becomes a sale only when the owner hands over the goods and presses cash, UPI or credit. The shop's price is used, and an item without a price is marked for the owner to add.

**Spoken jobs:** one sentence starts a list of steps, such as "dukaan band karo". Steps that only read run by themselves. Steps that write ask first. "Nahi" skips one, "ruko" stops the job, and a finished job lists what was really done. WhatsApp messages are prepared, but the owner sends them.

**Joining your own shop:** the owner says a name, then items, prices and stock. Clear sentences are read by plain rules on the phone, so they work offline when typed. Longer ones go to Gemini, and our code removes any figure that was not said. It asks for each missing number once, and "pata nahi" leaves it blank. New items on a later bill join the list by themselves. The sample shop stays separate.

**Dashboard:** every figure is added up from written records, on the phone. An item with no purchase bill shows "?" instead of a profit. Each chart has a table.

### Story mode (`/kahani`)

Six chapters for someone seeing the app for the first time: the unread bill, count it aloud, three more people, all day long, what comes next, can you trust it. Each chapter's name is painted on the shop's shutter, which rolls up on the real screen.

- **It is the real app.** The story types and presses on the actual pages, and the engine works out the answers. Tests check that the spoken figures match the engine.
- **Nothing is kept.** `src/lib/story/rehearse.ts` lends the app a copy of the sample shop. The owner's book, language and settings come back on leaving. We tested this with a saved book and a Tamil setting.
- **It uses no AI limit.** The bill is a saved reading, and the page says so. The 62 voice files (1.9 MB) were made beforehand with Kokoro-82M.
- **Every chapter starts fresh,** so any one can be shown alone. Pause, next, back, sound and close work by button and by keyboard.
- The idea of a guided story came from our own earlier project. The code here is new.

## 4. The assistant

1. **Ears.** The phone listens for loudness and cuts out one sentence at a time. Speaking over the assistant stops it.
2. **Was it meant for me?** After an answer it stays in conversation for 20 seconds. After that it needs its name, "Munshi". Other talk is ignored.
3. **On the phone first.** A softmax classifier over letter groups handles common questions. If it is under 62% sure, or a name is unknown, it passes the question on.
4. **Lookups.** Gemini may pick from a fixed list of tools for up to three rounds. It never sees the whole book, only what a tool returned.
5. **Check.** Every number in the answer must appear in a tool result or in the question. If not, the tool's own sentence is used.
6. **Write.** A clear cash or UPI sale is written as soon as it is said, and "wapas lo" removes it (owner's choice, can be switched off). It must be read by fixed rules, with every word a known item, a number or a polite filler, and must not be more than the shelf holds. Udhaar, a sale the model had to read, credit and shelf changes are repeated back and wait for "haan". "Haan" and "nahi" are read by fixed rules, not a model.

**Help questions** are answered from a small written guide, found by vector search. If nothing is close enough, it says it does not know. Embedding models on 30 unseen questions, right first and right in the top three:

| Model | First | Top three |
|---|---|---|
| **Gemini embedding (used, free tier)** | 29 | 30 |
| EmbeddingGemma 300M (open, 309 MB) | 28 | 29 |
| multilingual-e5-small (open) | 23 | not kept |
| multilingual MiniLM (open) | 16 | not kept |

EmbeddingGemma is the best open choice, but 309 MB is too much for a cheap phone.

**ElevenLabs agent:** created in our account on 24 December, with three tools, two knowledge documents (the guide and a list of shop words) and a workflow map. Its rules, example owner messages and languages are in `src/lib/agent/voice.ts`; `scripts/setup-elevenlabs.mjs` sends them.
- It accepts 15 languages: Hindi, English, Bengali, Telugu, Marathi, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia, Urdu, Assamese, Nepali and Sindhi. It refused the other eight Indian languages, so there the owner uses Munshi's own mic on Sarvam.
- It has no figures. Our app hands it each sentence in the owner's language from the checked list.
- ElevenLabs records conversations by default. We turned that off. The written conversation is deleted after 7 days.
- The free plan gives about 15 minutes a month. When it runs out the app says so, and Munshi's own voice goes on.

**When the voice service fails**, the phone's own voice reads the line after 7 seconds, if the phone has that language.

**Every screen by voice.** One Munshi is shared by all the owner's pages, so she keeps listening while the page changes.
- *Open, show, read:* "forecast dikhao" opens the page, highlights a part, reads it, then moves to the next. It works for the forecast, dashboard, book and every panel. These commands are matched by fixed rules on the phone, so they use no model quota once the words are heard.
- *Steering:* next, back, again, scroll, close, stop, help, bigger letters, silent, and change of language.
- *Delivery check without a tap:* count, "ginti poori", "photo lo" (a live camera inside the page), hear the result, "haan". Each count is said back.
- *New entries by voice:* price change, cash in hand, drawer count, supplier paid, damage claim, UPI arrived, order given, and goods a customer asked for that were not there. Each waits for "haan" and can be undone.
- *From our research on voice in shops:* change to give back at the counter, a spoken count of five shelves, and a note of lost sales that becomes advice.
- *Still needs a tap:* the first press of the microphone (a browser rule). A setting opens the microphone by itself once permission is given.

**Every tile by voice.** The microphone and example sentences sit inside each open tile. Its boxes fill from speech: notes and coins (or "ek ek karke poochho"), sale items and payment, order quantities, shelf counts, prices, expiry dates, customer orders and reminders. These use fixed rules (`src/lib/agent/tiles.ts`), so they need no model. A PIN for a phone call is still typed, and sending on WhatsApp stays with the owner.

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

**Festivals:** we found no public measurement of how much kirana sales rise at each festival, only sellers' own claims. So the app starts at +25%, says it is an assumption, and lets the owner change it. After a festival passes, it moves towards the shop's own sales. Each date in the calendar has a source link. Dates that depend on the moon, and those not yet announced (IPL 2027, Ramadan), are marked.

**The best order for a budget** is worked out exactly over whole boxes, counting only what can sell in 10 days. It is arithmetic, not a model.

## 6. Languages

| Part | Languages |
|---|---|
| Hears (as Sarvam states; we tested Hindi only) | Hindi, Hinglish, English and the other 21 scheduled languages |
| Speaks | 11: Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu |
| Shows on screen | All of the above, on the Munshi, delivery, customer and helper screens |

Hindi sentences come from fixed patterns such as "{supplier} को {amount} रुपये देने हैं". Each pattern is translated ahead of time from an English meaning written by hand. Names and amounts are filled in afterwards, so translation never touches a number.

A line is dropped if it loses a blank, uses the wrong script or adds a figure. A second model then reads each line for reversed meaning. The app shows Hinglish where a line was dropped. **No native speaker has read them yet.** The first attempt was thrown away because it reversed who owed whom.

**Answers in the language you speak (24 December, 6:15 PM).** The hearing service says which language it heard. If the letters it wrote agree, the app turns to that language, labels and voice too, and shows one tap to go back.
- It stays put for short words, for goods and numbers ("Surf 18"), and for talk not meant for Munshi.
- Nepali, Assamese, Maithili and other close neighbours need two sentences. Spoken Hindi is never turned into Urdu, because they sound the same. Both can still be chosen by hand.
- Tried with this Mac's voices, one sentence each: Tamil, Telugu, Bengali, Kannada, Hindi and English were all recognised (6 of 6). In the browser, a spoken Tamil question got a spoken Tamil answer, and a Hindi one brought Hinglish back. No real speaker has tried it. The other languages have not been tried by voice.
- With Sarvam out of credit, the voice comes from the phone. If the phone has no voice for a language, the answer is shown as text.

**A second look, 24 December, 5:40 PM.** We read the delivery lines again in 14 languages. 22 were wrong: in Tamil, Malayalam, Urdu and Maithili, "2 Surf are short" had become "2 Surf are small". 68 other lines had a letter from another script inside a word. All are corrected or removed, and a test now stops mixed letters. The newest 24 lines were written by our coding assistant in 19 languages, so no AI limit was spent. It is still a machine's work, and the other lines have not been read again.

The ledger (`/bahi`) and the supplier's slip (`/parchi`) are translated into 15 languages, also by our coding assistant. In the other languages they stay in Hinglish. The first page is in English only.

## 7. Design, structure and phone calls

**Design:** one 3D lane with one shop, which stays alive between pages. Each page is a different place to stand. On the Munshi screen it is dusk, and the camera moves to the shelf being discussed. The ring round the microphone is a clock of recent sound. Green means matched, marigold is the voice, and red is only a mismatch.

**Materials:** plaster, wood, steel, cloth, cardboard, packet film and brass are all painted by our own code when the page opens. No model or texture was downloaded. The light on every surface comes from the lane's own sky. Laptops also get reflections, contact shadows and a lens that keeps the subject sharp.

**What moves, and why:**
- The first screen is a shop shutter. It rolls up when the 3D shop is ready.
- The owner's screens are pages of one ledger. Next and previous turn in their own direction, and wide pages open upwards.
- Each spoken packet drops into the pan and the scale tips. A mismatch hangs a red board from the awning, and the missing packets glow.
- A wrong or old link shows a closed shutter and the way back.
- People who ask their device for less motion get none of this.

**Weak devices:** a phone with 2 GB of memory or less, data saver on, or no 3D support gets a still picture. Other phones draw 30 frames a second to save battery. Nothing is drawn once the shop has scrolled out of sight.

**One app, three layouts:** a laptop shows the whole shop on one screen, and the space bar is the microphone. An upright tablet puts the voice and every tool together, with the figures in pairs below. A phone keeps its five screens under the thumb. It installs from the browser, with no app store. It is a web app in its own window, not a separate Mac or Windows program.

**Structure:** Next.js and TypeScript, Three.js, tested code for all sums in `src/lib`, and server routes that hold the keys. The shop's book is saved in the browser. Customer comments, helper counts and supplier answers go through the server, ready for Supabase.

**Phone calls:** built for an ElevenLabs agent with an Exotel or Twilio number. No number is connected, so the screen runs a rehearsal and says so. See [the setup steps](PHONE-SETUP.md).

## 8. Privacy and safety

- No real Aadhaar, bank details or OTPs, as the event rules require.
- Sample shop and sample bills only. Real bills stay out of the public repository.
- Keys stay on the server and in ignored environment files.
- Audio is not kept after it becomes text.

- While the microphone is open, each spoken sentence goes to Sarvam to become text, including talk between customers. The screen says so. The microphone closes after four quiet minutes.
- A claim's photo is a small copy on the phone. It leaves only when the owner shares it, and it is deleted when the claim is settled. The assistant never sees it.
- Customer comments have phone numbers removed. Messages from others are deleted after 90 days.
- The owner can save a copy of the shop, bring it back, or erase everything (`src/lib/shop/backup.ts`). A plain page at `/niji` says where data goes.

## 9. Left to do

Sarvam credits, a voice test by a real person, native-speaker check, tests on real phones, real bills and packets, and owner visits. A strict list is in [SELF-REVIEW.md](SELF-REVIEW.md).

## 10. Test results

**Voice on every screen (24 December, computer voice in Chrome on a laptop):** "Munshi, forecast dikhao" and "dashboard kholo" were heard correctly, and the page opened, lit up and was read out. The count, sample bill, result and save were done with typed words through the same path. The camera opened and took a photo on "khicho"; it was a test picture, which the app rightly refused. The tiles and automatic sales were tried in the browser with typed words only. No real person or phone has tried this yet. The newest lines are not translated yet, so other languages show them in Hinglish.

**Automatic tests:** 706 pass (`npm test`). They cover counts, weights, matching, promises, packet dates, claims, sums, dues, sales, credit, profit, expiry, orders, the day report, spoken jobs, shop setup, dashboard sums, the forecast, every spoken line in every language, the assistant's limits, "haan" and "nahi", and cutting speech into sentences.

**Choosing the right lookup:** 30 of 30 on our own labelled questions, median 1.35 s (`scripts/agent-eval.mjs`). We wrote both the questions and the instructions, so expect less from real owners. An earlier run scored 20 of 30, because the free model quota ran out.

**Latest run, 44 questions, 24 December, after 12 noon:** 38 right, median about 1.2 s, slowest 9.3 s. Three misses were the free quota, used up by translations at the same time. The other three were right when asked again.

**Own shop, by computer voice at phone size:** the shop name was understood and kept after the browser closed. Two items with prices and stock were read from one sentence. "Tees packet" answered the one missing number. The shop then sold two Surf, gave the right stock, profit and dues, and said "not in my book" for an item it did not have. A sample bill of ₹3,196 was cut to ₹2,946, and two new items joined the list.

**Speed seen in these tests:** plain setup answers under 1 s, sentences needing Gemini about 5 s. The slowest took 14 s, while the connection to Sarvam was dropping. Bill reading takes about 4 s.

**Cost:** the AI for one delivery check costs about ₹0.13, worked out from measured use in [COST-AND-SCALE.md](COST-AND-SCALE.md). So far it all ran on free tiers and sign-up credit. To keep it low, common questions, sums, forecasts and clear setup sentences use no paid model.

**Supabase:** connected on 24 December, in Mumbai. The three tables are locked. The 38 guide entries are in the vector table, and the app's search answers from it. A test customer comment was saved. Requests without the key get 401.

**ElevenLabs agent (24 December):**
- **By voice, inside the app:** three Hindi sentences from a computer voice were played into the microphone. The agent heard all three, gave the right supplier due (₹1,200 by 26 December), asked before writing a sale of two Maggi, and after "haan" the app wrote ₹28. No real person or noisy shop has tried it yet.
- **By text:** 14 saved tests ran and 13 passed: lookups in Hindi, Tamil and Bengali, "haan" and "होय", refusing an OTP, and not claiming to send messages. Typed talks in Tamil, Bengali and Urdu gave the right figures in about 2 to 3 seconds.
- **Known fault:** when the owner switches from Hindi to Gujarati in the middle of a talk, the first answer can still come in Hindi. Choosing Gujarati in the app first avoids this.

**When a service runs out (24 December):** Sarvam's credits and Gemini's daily limit both ran out during our testing. Hearing now falls back to Gemini, which heard a test sentence correctly in 5.6 seconds. Speaking falls back to the phone's own voice, if it has the language. A third Gemini model was added. A plain sale is now understood on the phone, with no model.

**Installed app:** Chrome found no install problems. With the server switched off, all five owner screens opened, and moving between them worked. The first try missed two screens, which is fixed. Layouts were checked at 1440×900, 1180×820, 820×1180, 768×1024 and 375×812. No real tablet or phone has been used yet.

**Our own hearing on the phone:** 92.4% of item and number pairs right on two computer voices it had never met, 86.3% with people talking behind, and 53% on goods it was never taught. No real person has tried it. See [the model card](MODEL-CARD-SPEECH.md).

**On-phone classifier:** it answered 17 of 38 unseen questions itself and got none wrong. The rest went to the larger model.

**Hands-free conversation**, in the browser with a computer voice, one try each:

| Said | Result | Time after speaking |
|---|---|---|
| "Munshi, aaj ki bikri kitni hui?" | Correct, while interrupting its own greeting | 1.3 s |
| "Do Maggi aur ek Surf becha" | ₹168 repeated back, not yet written | 2.6 s |
| "Haan, likh do" | Written | 1.2 s |
| Talk about a birthday | Ignored | |

**New features, tried in the browser at phone size:** a customer ordered two Maggi and one Surf, the owner's screen showed ₹168, and the sale was written only on "Cash". The day's profit showed ₹24 (₹20 on Surf, ₹2 on each Maggi). On the sample delivery, Surf's rate rose from ₹120 to ₹125 and the note said profit fell from ₹20 to ₹15 a piece.

**Aage, tried in the browser** at laptop and phone size, on the sample shop: a claim was written, marked asked and closed; a short count showed ₹240 missing; "10 free 1" on 40 boxes was refused because it takes 67 days to sell; ₹100 in hand moved the cash warning to the top. We worked out one figure, the sales at risk, by hand and it agreed. Common Aage questions are understood without internet. **None of it has been tried by a shopkeeper**, and the new questions have not been tried by voice.

**Munshi on the phone** (24 December, in the browser): a computer voice said the command and then "haan ji". The right supplier was chosen and the talk began, with no touch. Hearing took about 3 to 6 seconds each time, because Gemini was standing in for Sarvam. With typed replies, "Aap robot ho kya?" and "gaadi kharab hai, do teen din lagenge" were handled correctly, and a claim in real mode was saved and brought back. **No real phone call or real supplier has been tried yet**, and the speaker method has not been tested with a second phone.

**Bill reading:** 3 of 3 lines and the total correct on our clean printed sample, in 3.8 s. On 25 December we damaged that picture on the computer: tilted, blurred, creased and dark. All 3 lines and the total were still right.

**New checks, 25 December:** each was tried in the browser at phone size, with typed words and mostly saved readings. The list of what was tried, and the faults it showed, is in [TEST-REPORT.md](TEST-REPORT.md). The packet was read once by the live AI, in 4.1 s, with every field right. It is a packet we drew ourselves.

**3D shop, production build, 24 December, on our M1 laptop:** every screen was ready in 0.8 to 1.4 s, and it drew a steady 60 frames a second at 1440 by 800. The first page sends about 1.6 MB with everything. Phone and tablet sizes were checked in the browser only, not on a real phone.

**Not tested:** a real person's voice, shop noise, a photographed paper bill, a cheap Android phone, an iPhone, a real phone call.

**Known limit:** the free Gemini quota can run out. The assistant then uses its word rules, and bill reading fails with a message.

## 11. Owner proof

None yet. Use the answers from `Shop-Visit-Sheet.pdf`.

## 12. Real or mocked

| Part | State |
|---|---|
| Spoken count, bill reading, spoken result | Real |
| Matching, sums, rate comparison | Real, in tested code |
| Promise, torn goods, old dues, claims, weights | Real, in tested code. No supplier has seen them yet |
| Packet reading | Real, live AI. The sample packet is drawn by us, and has a saved reading |
| Munshi, sales, credit, cash, order list, profit, day report | Real |
| Expiry risk | Real sums, on a forecast from made-up sales |
| 3D shop and scale | Real, drawn from the book. Not a live camera |
| Forecast models | Real, but trained on made-up sales. An own shop gets no forecast for 7 days, then an average of its own sales |
| Own shop setup | Real, saved in this phone's browser |
| Dashboard | Real sums. The sample shop's past is made up |
| Guide search | Real, in Supabase |
| ElevenLabs agent | Real and connected, tested by text and with a computer voice in the app. Not yet tried by a real person |
| Shop, supplier, items, past bills, comments | Sample data |
| Saving | Real, but only in this phone's browser |
| Helper counts, customer comments, supplier answers | Real, sent to Supabase. A comment was tested; counts and answers not yet |
| Supplier phone call | Code written, never run. Rehearsal only |

## 13. Decisions

- **The sample bill has a saved reading.** Free AI limits can run out while someone is trying the app. If the live read fails, the bundled sample alone loads a saved reading, with a note on screen. A person's own photo never does this.
- **The landing page leads with one job**, the delivery check. Everything else sits under "What else the shop can do". Other apps read purchase bills, and others count goods by voice. We name them in [RESEARCH.md](RESEARCH.md) and do not claim to be first.

- **Sales write themselves.** At a busy counter, "haan" after every packet is too slow. The risk is a misheard sale, so only fully understood ones are written, the line is read back, and "wapas lo" removes the last one. Talk near the shop that sounds exactly like a sale could still be written.

| Date and time | Decision | Reason |
|---|---|---|
| 24 Dec, morning | Lead with count against bill | Khata apps are crowded and overlap with our earlier project, Galla |
| 24 Dec, 9:36 AM | No code before 10:00 AM, including uncommitted code | Event rule 6 and the "not allowed" list; disqualification is final |
| 24 Dec, 10:15 AM | Next: incoming stock, bill dues and customer feedback, all linked to a checked delivery | The team wants a complete loop. They must feed the main flow, not become separate apps |
| 24 Dec, 10:20 AM | The seven-feature limit was lifted to cover the whole shop | The team wants one complete tool. The delivery check stays first in the demo |
| 24 Dec, about 11 AM | Translate fixed patterns ahead of time, not live | Live translation timed out, and could change an amount |
| 24 Dec, 9:40 AM | 3D must show real delivery data | Decoration alone would slow cheap phones |
| 24 Dec, 11:15 AM | Added profit, expiry, customer orders and a day report before going live | The team chose more features first. Each one reads the same book as the delivery check |
| 24 Dec, 11:20 AM | Review translations in batches of 45 with two models | One model given 300 lines at once rejected 281 correct Hindi lines |
| 24 Dec, about noon | Own shop setup and a dashboard | The team asked for both. The problem statement does not ask for either, but judges can now test with their own items |
| 24 Dec, about noon | Keep Gemini embeddings | Best result, free, and nothing to download on a weak phone |
| 24 Dec, 12:30 PM | Never translate the owner's words with a text translator | In a test it turned "gave Ramesh five Maggi on credit" into "took from Ramesh" |
| 24 Dec, 12:35 PM | Check shop rules at the source before adding them | The food licence limit had changed from ₹12 lakh to ₹1.5 crore in April 2026 |
| 24 Dec, about 5 PM | Paint every 3D surface in our own code | No licence questions, nothing heavy to download, and the shop looks like one place |
| 25 Dec, evening | Correct our own claim | We had written that we found no one else who checks a spoken count against the bill. We looked again and found two projects that do |
| 25 Dec, evening | Build what those two did not have | The last rate, the salesman's promise and the sales before the date all come from the shop's own book |
| 25 Dec, evening | Call goods "kharab" only when the owner did | A wrong word could start a quarrel with a supplier |
| 28 Dec | Stop listening while Munshi speaks | On a laptop the microphone heard her own voice, took it for a person and cut her off after 0.3 seconds. Now she finishes, and listening starts again 0.35 seconds later. Pressing the microphone or the space bar still stops her |
| 24 Dec, about 5 PM | Use the browser's own page transitions | No extra library. Old browsers simply change the page |

## 14. Commit rules

- Small commits, each one a real change, made when the work is done.
- Real times only. Never backdate or change a commit time.
- No AI co-author line, as the team prefers. The event allows AI coding assistants. If a judge asks, say openly that one was used.
- No code copied from Galla.

## 15. Round 2 checklist

| Requirement | State |
|---|---|
| Problem sentence at the top of the README | Done |
| Live demo link | https://maal-milao.vercel.app (Vercel, servers in Mumbai, updates on every push) |
| Public repository with run steps, real against mocked, and technology | Done |
| AI at the core | Done: hearing, bill reading, choosing lookups |
| An Indian language, plus voice, weak connection or cheap phone | Done in code. Not tried on a cheap phone |
| Honest AI: sources, "not sure", nothing invented | Done, with tests |
| Written within the 24 hours | Yes, with real commit times |
| Two-minute video (recommended) | Done, linked in the README. Made from the real app with computer voices |
| Sample data, no login | Done |
