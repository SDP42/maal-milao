# Connecting the phone

Until these steps are done, the "Supplier ko phone" panel runs as a rehearsal: it reads the script aloud and places no call.

1. In ElevenLabs, create an agent and choose Hindi as its language.
2. Import the phone number. ElevenLabs connects directly to Exotel, which gives Indian numbers. It asks for a label, the number, Account SID, API key, API token, region and the Voicebot Applet ID.
3. Paste the first message and the prompt below.
4. Fill in the `ELEVENLABS_` and `CALL_` values in `.env.local`. See `.env.example`.
5. Call one team phone and check that the transcript appears.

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
