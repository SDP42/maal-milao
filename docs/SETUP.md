# Setup and deployment

## On your own computer

Needs Node.js 22.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Without any keys, the screens, sums, forecast, typed sales and `npm test` all work.

| Key | Needed for |
|---|---|
| `GEMINI_API_KEY` | Reading bills, unusual questions, hearing as a backup |
| `SARVAM_API_KEY` | Hearing and speaking Indian languages |
| Supabase keys | Keeping customer, helper and supplier messages |
| ElevenLabs keys | The optional live voice agent |

Supabase, ElevenLabs and phone numbers are explained in [PHONE-SETUP.md](PHONE-SETUP.md).

## Deployment

The live app is on Vercel, with its server functions in Mumbai. Every push to `main` goes live in about two minutes. Keys are typed into Vercel's settings, never into the repository.

## Useful scripts

| Script | Does |
|---|---|
| `npm test` | All automatic tests |
| `scripts/agent-eval.mjs` | Scores the choice of lookup. Uses the Gemini limit |
| `scripts/make-languages.mjs` | Translates new lines. Uses the Gemini limit |
| `scripts/build-knowledge.mjs` | Fills the guide search |
| `training/` | Trains the hearing model, see [its card](MODEL-CARD-SPEECH.md) |
