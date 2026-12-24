# Maal Milao (माल मिलाओ)

> A kirana owner who takes deliveries alone struggles to check the supplier's bill while customers wait, which can cost them money on missing goods and quiet price rises.

**Maal gino, bill dikhao.** Count the goods aloud, photograph the bill, and hear what does not match before you pay.

Built during Hack4Hack Code Clash 2026, Round 2 (AI for Bharat).

## Try it

1. Open the shop and tap **Sample ginti daalo**, or press the mic and say "Surf 18, Maggi 40, Parle-G 24".
2. Tap **Ginti poori**, then **Sample bill use kijiye**.
3. Two Surf packs are missing. The scale tilts and the app speaks.
4. Say or type "Surf 18 nahi 20" to correct a count, or "haan" to save.

## How it works

- **Sarvam** turns Hindi and Hinglish speech into text, and speaks the result.
- **Gemini** copies the printed bill into fields. It is told never to guess.
- **Our own code** matches names and does every sum. No AI output is used as a total.
- **Three.js** draws the scale from the real numbers.

What is real, mocked and tested is listed in [the build report](docs/BUILD-REPORT.md).

## Run it

Needs Node.js 22.

```bash
npm install
cp .env.example .env.local   # add your own keys
npm run dev
```

`npm test` runs the matching tests. They need no keys.

An AI coding assistant was used, as the event allows.
