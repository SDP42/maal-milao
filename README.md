# Maal Milao (माल मिलाओ)

> A kirana owner who takes deliveries alone struggles to check the supplier's bill while customers wait, which can cost them money on missing goods and quiet price rises.

**Count it before you pay for it.** Count the goods aloud, photograph the bill, and hear what does not match, before the money goes. A voice assistant, Munshi, then keeps the rest of the shop's book.

Built by **Team Outliers** during Hack4Hack Code Clash 2026, Round 2 (AI for Bharat).

![The first page: a kirana lane, with the words Count it before you pay for it](docs/images/land.jpg)

## Links

| What | Where |
|---|---|
| **Live app** (no sign-up, opens with a sample shop) | https://maal-milao.vercel.app |
| **Delivery check**, the heart of the product | https://maal-milao.vercel.app/dukaan |
| **Munshi**, the voice assistant | https://maal-milao.vercel.app/aaj |
| **Story mode**: the product in six short chapters | https://maal-milao.vercel.app/kahani |
| **Video** | [Google Drive folder](https://drive.google.com/drive/folders/1vj2K-dLPXGvQJFnjkTUc-p21nlhmOyzM?usp=sharing) |
| **Slides** | [Google Drive, PDF](https://drive.google.com/file/d/10wqBzOWAcVIpCs5aeGAlI6THlqXRRJg0/view?usp=drive_link) |
| **Project report**, PDF, 23 pages | [Maal-Milao-Project-Report.pdf](https://maal-milao.vercel.app/reports/Maal-Milao-Project-Report.pdf) |
| **Technical documentation**, PDF, 12 pages | [Maal-Milao-Technical-Documentation.pdf](https://maal-milao.vercel.app/reports/Maal-Milao-Technical-Documentation.pdf) |
| **All reports** | [`docs`](docs/README.md) |

**In this file:** [Problem](#the-problem) · [Solution](#our-solution) · [Uniqueness](#what-makes-it-different) · [One-minute demo](#try-it-in-one-minute) · [Screens](#screens-from-the-app) · [All features](#everything-it-can-do-and-what-to-say) · [Architecture](#architecture) · [Our own AI model](#the-ai-we-trained-ourselves) · [Scores](#how-well-it-works) · [Limits](#what-we-have-not-proved) · [Run it](#run-it)

## The problem

1. **Rush hour.** The supplier's tempo often comes while customers are waiting, and one person is doing everything.
2. **No check.** The driver is in a hurry, so the bill is signed without counting.
3. **Hidden gaps.** A few packs may be missing, or a rate may have quietly gone up.
4. **No proof.** It is noticed days later. Then it is one person's word against another's.

**Who it is for:** the owner of a small neighbourhood shop, who may prefer speaking to typing, on an ordinary phone with a weak connection.

**How big is the group?** India has [over 1.4 crore kirana stores](https://www.tribuneindia.com/news/business/india-prepares-for-digidukaan-expansion-to-digitise-1-4-crore-kirana-stores/), by a Commerce Ministry figure carried by ANI. Redseer estimates that they held [about 91% of India's grocery market in 2025](https://redseer.com/reports/why-indias-mass-grocery-still-leans-on-kirana-stores/).

**Why one packet matters:** retailers of packaged goods earn [about 8 to 12%](https://www.business-standard.com/industry/news/fmcg-distributors-rally-to-defend-turf-against-online-competitors-125011200488_1.html), by one newspaper report. At 8%, one missing packet in a box of 12 costs about as much as the whole box earns. That last sum is ours.

**What we do not know yet:** how often a kirana delivery really comes short. We found no published figure, and our own shop visits are still to be done.

## Our solution

| Step | The owner says or does | The app does |
|---|---|---|
| 1. Count | "Surf 18, Maggi 40, Parle-G 24" | Writes each item and reads it back |
| 2. Photo | "Ginti poori", then "photo lo" | AI reads the lines of the paper bill |
| 3. Compare | Nothing | Our code compares the count, the bill, the last rate paid and what the salesman promised |
| 4. Hear | Listens | "Rukiye. The bill says 20 Surf, you counted 18. The rate went from ₹120 to ₹125" |
| 5. Haan | "Haan" | Saves it. Before that, nothing is saved |

In our sample delivery the bill falls from **₹3,196 to ₹2,946**. The app also speaks a polite line for the supplier: "Brother, 2 Surf are short. Please give 2 packets, or make the bill ₹2,946."

![Three phone screens: counting, the red warning, and the corrected amount](docs/images/delivery-check.jpg)

**Before paying, it also checks** torn goods, money still owed from last time, and one packet's date. Then it can say the difference in the supplier's own language.

![Three phone screens: 2 torn Surf and an old 240 rupees taken off the bill, a packet that ends on 30 December with 24 to hand back, and the polite line in Tamil](docs/images/more-checks.jpg)

## What makes it different

Checking a delivery before paying is not our invention, and neither is counting it by voice. Accounts apps turn a bill photo into an entry, [Match Scanner](https://matchscanner.app/) compares photos of the goods and the bill, and we found two recent voice projects like ours. They are named, with links, in [our research](docs/RESEARCH.md).

**What we built is that check for one person at a kirana counter.** Before paying, it answers five questions:

| Question | How it is answered |
|---|---|
| Did everything come? | The spoken count, against the photo of the bill |
| Did the rate go up? | Every rate, against the last bill |
| Did the salesman keep his word? | "Gupta ne Surf 118 bola" is noted when he says it, and compared when the goods come |
| Will it sell before its date? | One packet is shown to the camera. Its date is set against this shop's own sales |
| Is anything torn, or still owed from last time? | Both come off the bill |

In the two voice projects we did not find the last rate paid, the salesman's promise, the sales before the date, or hearing Hindi without internet. We may have missed something, so we never say "first" or "only".

| | A notebook, or memory | Maal Milao |
|---|---|---|
| Count | Kept in the head | Written as you speak, and read back |
| Rate | From memory | Compared with the last bill, for every item |
| A mistake | Found days later | Told at the door |
| Proof | One word against another | Count and bill photo, kept together |
| Torn goods | Forgotten until the next visit | A claim with a photo and a last date, shown before the next payment |
| Asking about dues or stock | Turn the pages | Ask aloud |

Six choices behind it:

1. **It checks before payment**, not after.
2. **The whole check works by voice**, without typing.
3. **We trained our own Hindi hearing model.** It is 27 MB, runs in the phone's browser, and needs no internet once downloaded.
4. **AI never does the sums.** It hears and reads. Tested code calculates. An answer with a figure that no lookup gave is thrown away.
5. **The owner decides.** A delivery waits for "haan". A plain cash or UPI sale is written at once, and "wapas lo" removes it.
6. **It answers in your language**, by following the one you speak or type.

## Try it in one minute

1. Open the [delivery check](https://maal-milao.vercel.app/dukaan) and tap **Sample ginti**.
2. Tap **Ginti poori**, then **Sample bill lagaiye**.
3. Two Surf packs are missing. The scale tilts and the app speaks.
4. Tap **Haan, likh do**.
5. Open [Munshi](https://maal-milao.vercel.app/aaj), press the microphone and say "1 Maggi", then "wapas lo".

To test with your own camera, use this sample bill:

<img src="docs/images/sample-bill.jpg" alt="The printed sample bill from Gupta Agency" width="420">

If the live AI is busy, the sample bill uses a saved reading and says so. Your own photo is always read live.

## Screens from the app

**Munshi, the home screen.** Sales, dues and what will run out first, around one microphone.

![Munshi's home screen](docs/images/aaj.jpg)

**What is coming.** A 30-day forecast, festivals, and one ranked list of what to do today.

![The forecast page](docs/images/aage.jpg)

**Dashboard.** Sales, margin, mistakes caught and credit.

![The dashboard](docs/images/dash.jpg)

**Other people and jobs.** A helper counts on their own phone, a customer orders from the counter QR, Munshi rings suppliers, and goods near expiry are listed.

![Helper, customer, supplier call and expiry screens](docs/images/people-and-jobs.jpg)

**Story mode.** Six chapters, in English or Hindi, in about three minutes. It presses the real buttons on a copy of the sample shop, so nothing is saved. All voices are computer-made.

![Story mode](docs/images/kahani.jpg)

## Everything it can do, and what to say

**The delivery check** (`/dukaan`)

1. Tap **Sample ginti**, or press the mic and say "Surf 18, Maggi 40, Parle-G 24".
2. Tap **Ginti poori**, then **Sample bill lagaiye**.
   If the live AI is busy, this one sample uses a saved reading and says so. Your own photo is always read live.
3. Two Surf packs are missing. The scale tilts and the app speaks.
4. Correct a count by voice, or say "haan" to save.

More that works on this page:

- **Loose goods:** "cheeni pachaas kilo" is compared in kilos, and oil in litres.
- **A promise:** "Gupta ne Surf 118 bola, 10 par 1 free". It is your own note, so you can send it to the supplier for his "haan".
- **One packet:** *Packet ki photo* reads the date, weight and MRP, and says about how many will sell by then. "10 wapas kar do" takes 10 off the bill. *Sample packet* shows it without a camera.
- **Torn goods:** "Surf 18, do phate hue".
- **Old dues:** if this supplier still owes you, it is shown before you pay. "Pehle ka ghata do" takes it off.
- **His language:** "supplier ko Tamil mein bolo" speaks the polite line in Tamil. Your screen stays as it is.
- A delivery left halfway opens again where you stopped.

**Munshi** (`/aaj`). Tap the microphone once and keep talking.

- "Munshi, Shree Traders ko kitna dena hai?" gives the amount and the bill it came from.
- "1 Maggi", or "bhaiya do Maggi dena", is written at once: today's sales go up and the shelf goes down. "Wapas lo" takes it back. Udhaar, and anything unclear, still waits for "haan". The *Awaaz* menu can turn this off.
- Every tile listens for its own words: "500 ke 4, 200 ke 3, sikke 35" fills the cash count, and "Maggi 12 March, 10 packet" notes an expiry date.
- "Aaj kitna munafa hua?" subtracts the rate on your last bill. It names any item that has no bill.
- "Kaunsa maal expire hone wala hai?" says what may be left unsold on its date.
- "Din ka hisaab sunao" reads out the day when you close the shop.
- Customers scan the counter QR and say what to pack. It becomes a sale only when you hand it over.
- "Is hafte kya mangana hai?" gives an order list from the forecast.

**Every screen, by voice.** The microphone stays on while the screen changes, and a voice bar sits on the forecast, book and dashboard pages.

- "Forecast dikhao" opens the forecast page, lights up each part and reads it aloud. "Agla", "pichhla" and "ruko" steer it.
- "Dashboard kholo", "udhaar khata kholo" and "tyohaar dikhao" open, show and read those screens.
- "5000 mein kya mangaun?" fills the box on the page and reads the answer.
- On the delivery page, "ginti poori", "photo lo" and "haan" finish the whole check without a tap.
- "Stock ginwao" asks for five items one by one and writes them after one "haan".
- "Kya bol sakta hoon?" says what works on that screen. The voice bar also has a typing box for noisy shops.

**One sentence, a whole job.** Say "Munshi, dukaan band karo". The steps appear and are read out one by one. Every write asks first, and "ruko" stops it.

**Munshi makes the call.** Say "Gupta Agency ko phone karke order do", "sabse sasta rate pata karo" or "Ramesh ko udhaar ke liye phone karo". She asks first, then the talk appears live with the day and rate she was told.

- *Namoona dekho* plays both sides. *Aap jawab dijiye* lets you answer as the supplier. Both are demos and write nothing.
- *Asli phone, speaker par* works on a real call: ring them from another phone and keep it on speaker.
- She says she is an AI, never agrees to a price, and asks who is speaking before mentioning credit.

**What is coming, and what to do** (`/aage`).

- **Today:** one ranked list with rupees beside each line. "Munshi kare" does the whole job and asks first.
- **Festivals and cricket:** 183 dated events across faiths and states. It says what to order and by when.
- **Money:** two weeks of cash, whom to pay first, and the best order for a budget.
- **Goods:** is this scheme worth it, what if I raise the price, how much milk for tomorrow, what to count. Claims for torn or old goods carry a photo, and a last date from the days each supplier allows.
- **Customers and papers:** who stopped coming, whether to give credit, licence dates, a record for the bank.

The festival rise starts as an assumption of 25%, which the owner can change. It then learns from the shop's own sales.

**Your own shop** (`/shuru`). Say the shop's name, then your items: "Surf 1 kilo, khareed 120, bikri 140, 20 packet". It asks only for what you left out. A photo of an old bill works too. Every other screen then runs on your items.

**Dashboard** (`/dashboard`). Sales, profit, mistakes caught, supplier record and credit age, for 7, 30 or 90 days. It can read itself aloud and download a file for Excel.

**On a laptop, tablet or phone.** Open **Awaaz**, then **App install karo**. It gets its own window and icon. The screens, the book and typed questions then open without internet. Bill photos need it, and so does speech, unless **Phone par hi suno** is on (Hindi only, 27 MB once). On a laptop, the space bar opens Munshi's microphone.

No login is needed. The opening shop, its suppliers and its bills are sample data. Your own shop stays on your phone.

## Architecture

![Architecture: phone, server gate, AI, our code, haan, saving and speaking](docs/images/architecture.jpg)

```mermaid
flowchart LR
  A[Owner counts aloud] --> B[Speech to words]
  C[Photo of the bill] --> D[Bill to lines]
  B --> E[Our code compares count, bill and last rate]
  D --> E
  E --> F[Speaks and shows what does not match]
  F --> G{Owner says haan}
  G -->|yes| H[Saved in the shop's book on the phone]
  G -->|no| A
```

### Tech stack

| Layer | Made with |
|---|---|
| Screens | Next.js 16, React 19, TypeScript, Tailwind CSS 4, installable as an app |
| 3D shop | Three.js, React Three Fiber, Drei. Surfaces are painted by our own code |
| Hearing | Sarvam, Gemini, and our own model with ONNX Runtime Web |
| Reading bills | Gemini Flash-Lite models |
| Assistant | Our own rules, a small classifier on the phone, and Gemini choosing from fixed lookups |
| Speaking | Sarvam, the phone's own voice, or Gemini. An ElevenLabs agent is optional |
| Forecast | Four small models in our own code, retrained on the phone |
| Data | The shop's book stays in the browser. Shared messages and guide search use Supabase Postgres with pgvector |
| Checks | zod on every request, request limits, 663 Vitest tests |
| Hosting | Vercel, Mumbai region |

## How each part works

| Step | What does it |
|---|---|
| Hearing and speaking | Sarvam. When it is out of credit, as it is now, Gemini hears, and the phone's own voice speaks, or Gemini's if the phone has none for that language. The phone itself cuts speech into sentences |
| Hearing without internet | A small Hindi model we trained further on shop talk. It runs in the browser. Turn it on under **Awaaz**, *Phone par hi suno* |
| Common questions | A small text classifier trained on the phone. It answers only when it is sure |
| Harder questions | Gemini chooses from fixed lookups over the shop's records, up to three rounds |
| Setting up a shop | Plain rules on the phone, and Gemini for longer sentences. A figure nobody said is thrown away |
| Shop help | Vector search over a small guide |
| Searching complaints by meaning | Gemini embeddings plus spelling |
| Reading the bill or one packet | Gemini, told to copy what is printed and never to guess. Our code works out the last date |
| What to order | Four forecasting models compete on past weeks, on the phone |
| Every sum | Our own tested code, never a model |

An answer is thrown away if it contains a figure that no lookup returned. A clear cash or UPI sale is written when it is said, and "wapas lo" removes it. Everything else waits for "haan".

**Languages:** speak in any of them and Munshi answers in the same one, with one tap to go back. There is also a picker with Hinglish, English and the 22 scheduled languages. Up to 17 of them can be spoken aloud, while the free limit lasts. We have tried about ten. The rest are shown as text. In our test, spoken Odia was taken for Hindi. The translations are by machine and have not been read by native speakers.

## The AI we trained ourselves

We started from an open model, [whisper-tiny-vaani-hindi](https://huggingface.co/ARTPARK-IISc/whisper-tiny-vaani-hindi) by ARTPARK-IISc, and trained it further on Hindi shop talk made with computer voices.

- After the first training it knew our goods well, but turned new goods into ones it knew: 16 of 100 right.
- We trained again with more goods and everyday talk, then mixed the versions. New goods rose to 53 of 100. Known goods fell from 96.0% to 92.4%.
- When it is unsure, the app asks the online AI. Without internet it reads the line back and waits, or asks again.

The training code is in [`training`](training/README.md), and the full story is in the [model card](docs/MODEL-CARD-SPEECH.md).

## How well it works

| Part | Score | Tested on |
|---|---|---|
| Our hearing model, known goods | 92.4% of items and numbers right | 200 lines, two computer voices it had never met |
| The same, with people talking behind | 86.3% | The same lines, with real talk mixed in |
| The same, goods it was never taught | 53% | 80 lines |
| Choosing the right lookup | 38 of 44 | Questions we wrote |
| Guide search | 29 of 30 | Questions we wrote |
| Bill reading | 3 of 3 lines | One clean sample bill |
| Packet reading | Name, weight, MRP and dates right | One sample packet we drew ourselves |
| Automatic tests | 663 pass | Sums, matching, promises, claims, dues, stock, languages |

How each was measured, and how far to trust it, is in [ACCURACY.md](docs/ACCURACY.md).

## Without internet

| Works | Needs internet |
|---|---|
| The main screens, the book, sums and forecast, after one visit | Reading a new bill or packet photo |
| Hindi speech, if **Phone par hi suno** was turned on earlier | Harder questions |
| The full voice check with the saved sample bill | Messages from customers, helpers and suppliers |

We tested this with the server switched off and two computer voices.

## Privacy and safety

- The shop's book stays on the phone. No login is needed.
- Speech goes to Sarvam or Google unless the phone hears it by itself. Bill and packet photos go to Google. Our server saves none of them. A claim's photo stays on the phone until the owner sends it.
- Messages from others are deleted after 90 days. The owner can erase everything.
- No Aadhaar number, bank detail or OTP is ever needed. All shops, bills and names in the app are samples.

The app explains this at [/niji](https://maal-milao.vercel.app/niji). More in [Privacy](docs/PRIVACY-AND-SAFETY.md), [Security](docs/SECURITY.md) and [Responsible AI](docs/RESPONSIBLE-AI.md).

## What we have not proved

1. No real shop has used it yet.
2. Only computer voices have been tested, not real people.
3. No real phone has been measured. No real shop bill, handwritten bill or real packet has been read.
4. The forecast was tested on made-up sales, where a plain weekday average did about as well.
5. Spoken Odia is taken for Hindi, and no native speaker has read our translations.
6. Free AI limits can run out in a busy hour. The app then uses its backups, which know less.
7. A salesman's promise is only the owner's own note until the supplier agrees in writing.

**Next:** visit three shops, check ten real deliveries, and write down every mistake. The [self-review](docs/SELF-REVIEW.md) questions every feature this way.

## Reports

| [![Cover of the project report](public/reports/project.webp)](public/reports/Maal-Milao-Project-Report.pdf) | [![Cover of the technical documentation](public/reports/technical.webp)](public/reports/Maal-Milao-Technical-Documentation.pdf) |
|---|---|
| [**Project report**](public/reports/Maal-Milao-Project-Report.pdf), 23 pages: the problem, the answer, every feature, scores, cost, limits and sources | [**Technical documentation**](public/reports/Maal-Milao-Technical-Documentation.pdf), 12 pages: the engine, our hearing model, the assistant, data, security and tests |

The longer notes behind them are in [`docs`](docs/README.md). Start here:

- [Technical report](docs/TECHNICAL-REPORT.md): how it is built.
- [Models](docs/MODELS.md) and [accuracy](docs/ACCURACY.md): what each one does, and how often it is right.
- [Our speech model](docs/MODEL-CARD-SPEECH.md): how we trained it, and where it fails.
- [Self-review](docs/SELF-REVIEW.md): the hard questions, and what is still weak.
- [Privacy](docs/PRIVACY-AND-SAFETY.md), [security](docs/SECURITY.md) and [responsible AI](docs/RESPONSIBLE-AI.md).
- [Build report](docs/BUILD-REPORT.md): what is real, mocked and tested.

## What is in this repository

| Folder | Holds |
|---|---|
| `src/app` | Pages and server routes |
| `src/components` | Screens, the 3D shop and the voice controls |
| `src/lib/engine` | Counting, matching and comparing |
| `src/lib/shop` | The book: sales, stock, dues, profit, festivals |
| `src/lib/agent` | Munshi: lookups, rules and jobs |
| `src/lib/ml` | Forecasts and the question classifier |
| `src/lib/speech`, `public/ears` | Our hearing model on the phone |
| `training` | How that model was trained |
| `supabase` | Database setup |
| `docs` | Every report |

## Run it

Needs Node.js 22.

```bash
npm install
cp .env.example .env.local   # add your own keys
npm run dev
```

`npm test` needs no keys. [Connecting Supabase, ElevenLabs and a phone number](docs/PHONE-SETUP.md) is optional.

An AI coding assistant was used, as the event allows.

## Team Outliers

Swayam Panchal · Jeevesh Bodhani · Rishit Lahoti · Shreyas Kale
