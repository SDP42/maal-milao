# Security

What protects the app, checked against the OWASP list of risks for AI apps (2026 edition). No outside expert has tested it.

## Basics

- Keys stay on the server, in ignored files and in Vercel. None is in the repository.
- Every request is checked for shape and size, and limited for each visitor.
- The database tables are locked. The public key can read and write nothing.
- A shop's messages open only with a long private key held on the owner's phone.
- Starting a paid voice talk or a phone call needs a PIN. Calls go only to numbers on a fixed list.
- The browser is told that only this site may use its camera and microphone, and that no other site may show it in a frame.
- Links with a private code are never saved for offline use.
- `npm audit` found no known problem in the packages the live app uses (24 December).

## The ten AI risks

| Risk | What we do | What is left |
|---|---|---|
| 1. Prompt injection | Words, bills and lookup results are marked as data. The AI can only pick from fixed lookups | A clever bill could still be misread. The owner sees every line before saving |
| 2. Leaking private data | The AI sees only one lookup's result, not the book | Questions and results do go to Google |
| 3. Too much power | It cannot pay, message or delete. Writes wait for "haan" | A clear sale is written at once, and can be undone |
| 4. Supply chain | Few packages, fixed versions, licences listed | Models are downloaded from their makers without our own check |
| 5. Poisoned data | We wrote the training sentences ourselves | The open starting model's own data is outside our control |
| 6. Runaway use | Request limits, size limits, three rounds at most | The limit is held in one server's memory, so it is not a hard cap |
| 7. Wrong answers stated as fact | Figures must come from a lookup, otherwise the answer is dropped | Words around a figure can still be wrong |
| 8. Hidden instructions exposed | They hold no secret. They are in this repository | Nothing |
| 9. Search weaknesses | The guide is public. Comments are searched on the owner's phone | Nothing known |
| 10. Unsafe use of AI output | Replies must fit a strict shape and are shown as plain text | Nothing known |

## Known weak points

- The book is not locked inside the browser. Anyone who can unlock the phone can read it.
- A saved copy of the shop is a plain file. Whoever has it can read the book and the shop's messages.
- There are no user accounts, so two phones cannot safely share one shop.
- The request limits start again when a server restarts.

**Source:** [OWASP Top 10 for LLM Applications 2026](https://genai.owasp.org/top-10-for-llm-applications-2026/).
