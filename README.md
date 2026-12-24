# Maal Milao (माल मिलाओ)

> A kirana owner who takes deliveries alone struggles to check the supplier's bill while customers wait, which can cost them money on missing goods and quiet price rises.

**Count it before you pay for it.** Other shop apps we looked at record the supplier's bill. This one checks it against what actually arrived, before the money goes. Count the goods aloud, photograph the bill, and hear what does not match. A voice assistant, Munshi, then keeps the rest of the shop's book.

**Live app: https://maal-milao.vercel.app** (open [the delivery check](https://maal-milao.vercel.app/dukaan) or [Munshi](https://maal-milao.vercel.app/aaj); it starts with a sample shop, so no sign-up is needed)

Built during Hack4Hack Code Clash 2026, Round 2 (AI for Bharat).

## Watch the story first

**[Open story mode](https://maal-milao.vercel.app/kahani)**, or tell Munshi "kahani sunao". Six short chapters show the problem and then the answer, in English or Hindi, in about three minutes. It walks through the real app: a hand presses the real buttons, a light follows what matters, and a voice explains. Start from any chapter, pause it, or go back.

It runs on a copy of the sample shop, so nothing it does is saved. The bill shown was read by the AI earlier. All voices are computer-made.

## Try it

**The delivery check** (`/dukaan`)

1. Tap **Sample ginti**, or press the mic and say "Surf 18, Maggi 40, Parle-G 24".
2. Tap **Ginti poori**, then **Sample bill lagaiye**.
   If the live AI is busy, this one sample uses a saved reading and says so. Your own photo is always read live.
3. Two Surf packs are missing. The scale tilts and the app speaks.
4. Correct a count by voice, or say "haan" to save.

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
- **Goods:** is this scheme worth it, what if I raise the price, how much milk for tomorrow, what to count, what to claim back.
- **Customers and papers:** who stopped coming, whether to give credit, licence dates, a record for the bank.

The festival rise starts as an assumption of 25%, which the owner can change. It then learns from the shop's own sales.

**Your own shop** (`/shuru`). Say the shop's name, then your items: "Surf 1 kilo, khareed 120, bikri 140, 20 packet". It asks only for what you left out. A photo of an old bill works too. Every other screen then runs on your items.

**Dashboard** (`/dashboard`). Sales, profit, mistakes caught, supplier record and credit age, for 7, 30 or 90 days. It can read itself aloud and download a file for Excel.

**On a laptop, tablet or phone.** Open **Awaaz**, then **App install karo**. It gets its own window and icon. The screens, the book and typed questions then open without internet. Bill photos need it, and so does speech, unless **Phone par hi suno** is on (Hindi only, 27 MB once). On a laptop, the space bar opens Munshi's microphone.

No login is needed. The opening shop, its suppliers and its bills are sample data. Your own shop stays on your phone.

## How it works

| Step | What does it |
|---|---|
| Hearing and speaking | Sarvam. When it is out of credit, as it is now, Gemini hears, and the phone's own voice speaks, or Gemini's if the phone has none for that language. The phone itself cuts speech into sentences |
| Hearing without internet | A small Hindi model we trained further on shop talk. It runs in the browser. Turn it on under **Awaaz**, *Phone par hi suno* |
| Common questions | A small text classifier trained on the phone. It answers only when it is sure |
| Harder questions | Gemini chooses from fixed lookups over the shop's records, up to three rounds |
| Setting up a shop | Plain rules on the phone, and Gemini for longer sentences. A figure nobody said is thrown away |
| Shop help | Vector search over a small guide |
| Searching complaints by meaning | Gemini embeddings plus spelling |
| Reading the bill photo | Gemini, told never to guess |
| What to order | Four forecasting models compete on past weeks, on the phone |
| Every sum | Our own tested code, never a model |

An answer is thrown away if it contains a figure that no lookup returned. A clear cash or UPI sale is written when it is said, and "wapas lo" removes it. Everything else waits for "haan".

**Languages:** speak in any of them and Munshi answers in the same one, with one tap to go back. There is also a picker with Hinglish, English and the 22 scheduled languages. Up to 17 of them can be spoken aloud, while the free limit lasts. We have tried about ten. The rest are shown as text. In our test, spoken Odia was taken for Hindi. The translations are by machine and have not been read by native speakers.

## Reports

All of them are in [`docs`](docs/README.md). Start here:

- [Technical report](docs/TECHNICAL-REPORT.md): how it is built.
- [Models](docs/MODELS.md) and [accuracy](docs/ACCURACY.md): what each one does, and how often it is right.
- [Our speech model](docs/MODEL-CARD-SPEECH.md): how we trained it, and where it fails.
- [Self-review](docs/SELF-REVIEW.md): the hard questions, and what is still weak.
- [Privacy](docs/PRIVACY-AND-SAFETY.md), [security](docs/SECURITY.md) and [responsible AI](docs/RESPONSIBLE-AI.md).
- [Build report](docs/BUILD-REPORT.md): what is real, mocked and tested.

## Run it

Needs Node.js 22.

```bash
npm install
cp .env.example .env.local   # add your own keys
npm run dev
```

`npm test` needs no keys. [Connecting Supabase, ElevenLabs and a phone number](docs/PHONE-SETUP.md) is optional.

An AI coding assistant was used, as the event allows.
