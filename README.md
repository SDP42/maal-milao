# Maal Milao (माल मिलाओ)

> A kirana owner who takes deliveries alone struggles to check the supplier's bill while customers wait, which can cost them money on missing goods and quiet price rises.

**Count it before you pay for it.** Count the goods aloud, photograph the bill, and hear what does not match. A voice assistant, Munshi, then keeps the rest of the shop's book.

Built during Hack4Hack Code Clash 2026, Round 2 (AI for Bharat).

## Try it

**The delivery check** (`/dukaan`)

1. Tap **Sample ginti**, or press the mic and say "Surf 18, Maggi 40, Parle-G 24".
2. Tap **Ginti poori**, then **Sample bill lagaiye**.
3. Two Surf packs are missing. The scale tilts and the app speaks.
4. Correct a count by voice, or say "haan" to save.

**Munshi** (`/aaj`). Tap the microphone once and keep talking.

- "Munshi, Shree Traders ko kitna dena hai?" gives the amount and the bill it came from.
- "Do Maggi aur ek Surf becha" repeats the sale back. It is written only after "haan", and "wapas lo" undoes it.
- "Aaj kitna munafa hua?" subtracts the rate on your last bill. It names any item that has no bill.
- "Kaunsa maal expire hone wala hai?" says what may be left unsold on its date.
- "Din ka hisaab sunao" reads out the day when you close the shop.
- Customers scan the counter QR and say what to pack. It becomes a sale only when you hand it over.
- "Is hafte kya mangana hai?" gives an order list from the forecast.

No login is needed. The shop, suppliers and bills are sample data.

## How it works

| Step | What does it |
|---|---|
| Hearing and speaking | Sarvam. The phone itself cuts speech into sentences |
| Common questions | A small text classifier trained on the phone. It answers only when it is sure |
| Harder questions | Gemini chooses from fixed lookups over the shop's records, up to three rounds |
| Searching complaints by meaning | Gemini embeddings plus spelling |
| Reading the bill photo | Gemini, told never to guess |
| What to order | Four forecasting models compete on past weeks, on the phone |
| Every sum | Our own tested code, never a model |

An answer is thrown away if it contains a figure that no lookup returned. Nothing is written without "haan".

**Languages:** a picker with Hinglish, English and the 22 scheduled languages. Munshi hears all of them and speaks 11. The rest are shown as text. The translations are by machine and have not been read by native speakers.

What is real, mocked and tested, with scores, is in [the build report](docs/BUILD-REPORT.md).

## Run it

Needs Node.js 22.

```bash
npm install
cp .env.example .env.local   # add your own keys
npm run dev
```

`npm test` needs no keys. Phone calls need [extra setup](docs/PHONE-SETUP.md).

An AI coding assistant was used, as the event allows.
