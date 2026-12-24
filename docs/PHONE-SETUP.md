# Connecting Supabase, ElevenLabs and a phone

The app runs without any of these. Each one switches on when its values are in `.env.local`. Restart the server afterwards. Never paste a key into a chat, a commit or a screenshot.

## Supabase

Without it, customer comments, helper counts and supplier answers are lost when the server restarts.

1. Create a project and copy its URL, publishable key and secret key into `.env.local`.
2. In the SQL editor, run the three files in `supabase/migrations`, in order.
3. Run `node --env-file=.env.local scripts/build-knowledge.mjs`. It fills the vector table with the guide.

## ElevenLabs voice agent

1. Put `ELEVENLABS_API_KEY` in `.env.local`, and choose any `CALL_PIN`.
2. Run `node --env-file=.env.local scripts/setup-elevenlabs.mjs`. It creates the knowledge base, the tools, the shop agent and the supplier-call agent, and saves both agent ids.

The agent only listens and speaks. Its tools call our own code, so it cannot write anything without "haan".

## Phone number

Until these steps are done, the "Supplier ko phone" panel runs as a rehearsal: it reads the script aloud and places no call.

1. Import the number in ElevenLabs. It connects directly to Exotel, which gives Indian numbers. It asks for a label, the number, Account SID, API key, API token, region and the Voicebot Applet ID.
2. Fill in `ELEVENLABS_PHONE_ID` and `CALL_NUMBERS`. See `.env.example`.
3. Call one team phone and check that the transcript appears.

The setup script already uses the words below. They are here to read or change.

**First message**

```
नमस्ते, मैं माल मिलाओ की एआई सहायक हूं, दुकान की तरफ़ से बोल रही हूं। {{message}}
```

**Prompt**

```
You phone a supplier for a small kirana shop. You are an AI and you say so if asked.
Supplier: {{supplier}}. What the shop wants to say: {{message}}
Speak simple, polite Hindi. One short sentence at a time. Say only what is in the message above.
Never agree to a price, a payment or a new order. Never accuse anyone. If asked for anything else, say the owner will call back.
Repeat the supplier's answer once to confirm it, thank them, and end the call.
Never ask for bank details, an OTP or an Aadhaar number. If the person does not want to talk to an AI, apologise and end the call.
```

**Limits built into the app:** only numbers listed in `CALL_NUMBERS` on the server can be called, a PIN is needed, the owner confirms each call, and there can be three attempts a minute.
