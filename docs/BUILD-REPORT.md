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

The list is fixed at seven, so each one can be finished and tested. No feature is added unless one is removed.

| # | Feature | What it does | Order |
|---|---|---|---|
| 1 | Spoken count | Turns "Surf 18, Maggi 40" into a list, in Hindi or Hinglish | First |
| 2 | Bill photo | Reads items, quantity, rate and total from a photo | First |
| 3 | Three-way check and polite line | Compares the count, this bill and the last bill, then gives one sentence to say | First |
| 4 | Taraazu twin | A 3D balance scale. Goods on one side, the bill's claim on the other. Missing packs appear as empty outlines | Second |
| 5 | Box and free-pack checks | Turns boxes into pieces, checks "10 + 1 free", and asks when unsure | Second |
| 6 | Ask your bills | Answers "HUL ko kitna dena hai?" and shows the bill used | Third |
| 7 | Supplier phone call | After "haan", an AI voice asks the supplier for the missing packs | Third |

Part of the design, not extra features: the landing page, personas, typing in place of voice, and a flat view for cheap phones.

**Dropped:** the call-in line and supplier patterns. The second needs months of real data to be honest.

### Personas

The persona changes how the app speaks. It never changes the numbers.

| Persona | Behaviour |
|---|---|
| Busy owner | Problems only, one short sentence |
| New user | Explains each step |
| Helper | Can count, but cannot approve payment |
| Silent counter | Shows amounts and does not speak them |

## 4. Where each technology is used

Every item has a job. Anything without a job is left out.

| Technology | Job | Notes |
|---|---|---|
| Sarvam speech to text | Hindi and Hinglish counting | Clips up to 30 seconds; shop items sent as hints |
| Sarvam text to speech | Changing sentences with names and numbers | |
| ElevenLabs | Fixed lines, and the phone agent | Free plan is non-commercial and needs attribution |
| Vision model | Reads the bill photo | Chosen by a test on our own 10 bills |
| Embeddings and fuzzy match | Links "Surf" to "SURF EXL 1KG" | Low confidence becomes a question |
| Statistics (median and spread) | Finds an unusual rate from past bills | Needs several earlier bills; otherwise says so |
| Agentic RAG | A model picks from a few fixed tools: find bills, find dues, find rate history, find offers | Every answer shows its source. No record means no answer |
| Three.js | The delivery twin and the voice orb | |
| Supabase | Database, file storage, vector search, live updates | Row-level security on every table |

**We do not train a deep-learning model.** We use pre-trained ones, and will say so if a judge asks.

**Rule for money:** AI understands speech and photos. Ordinary tested code does every sum and comparison.

## 5. Interface

**Idea:** a hand-painted Indian shop. The landing page is a steel shutter that rises as you scroll. Behind it is a brass taraazu (balance scale).

- **Left tray:** goods counted by the owner. **Right tray:** the same goods as paper packs, because that is only what the bill claims.
- The number of packs drawn is the real number, up to 60 for each item. The scale tilts when the two sides differ. The tilt shows direction, not exact weight.
- **Missing packs** float above the gap as pink outlines.
- **The voice** is a painted roundel whose petals follow the real microphone level.
- Results drop in as a hanging signboard, in text as well as speech.
- **Weak phones, data saver and reduced motion** get a flat drawing instead of 3D.

The twin shows the *recorded* delivery. It is not a live camera view.

## 6. Architecture

| Part | Choice | Why |
|---|---|---|
| App | Next.js with TypeScript | One codebase for screens and server |
| 3D | Three.js with React Three Fiber | Works inside the same app |
| Data | Supabase Postgres, Storage, pgvector | Database, photos and search together |
| Hosting | Vercel | Quick public link |
| Phone | ElevenLabs agent connected to a bought number | Calls our server for facts |

**Path of a delivery:** microphone and camera, then our server (which holds the keys), then speech and vision models, then checks in code, then the owner's "haan", then Supabase.

**If a service fails:** speech falls back to typing, the bill falls back to manual entry, and 3D falls back to 2D.

### Data stored

| Table | Holds |
|---|---|
| shops | Shop, language, persona |
| suppliers | Name and phone |
| products, aliases | Items, pack sizes and the names people use |
| deliveries | One delivery, its status and totals |
| count_lines | What was counted, with the words spoken |
| bill_lines | What the bill says, with reading confidence |
| findings | Each mismatch, its amount and its evidence |
| ledger | Amounts owed and paid; added to, never edited |
| calls | Purpose, consent, outcome |

## 7. Phone calls

- The team buys the number. Search results say Twilio calls to Indian phones can come only from non-Indian numbers, so check this before paying.
- **Ask ElevenLabs or Twilio first:** will this exact number ring an Indian mobile, and are any documents needed?
- The AI says it is an AI at the start of each call.
- A supplier call happens only after the owner says "haan". It states the mismatch politely and never accuses.
- In the demo, call only team members' phones.
- Limit calls per visitor, so the public link cannot be misused.

## 8. Privacy and safety

- No real Aadhaar, bank details or OTPs, as the event rules require.
- Sample shop and sample bills only. Real bills stay out of the public repository.
- Keys stay on the server and in ignored environment files.
- Audio is not kept after it becomes text.

## 9. Build order

| Time | Goal | Done when |
|---|---|---|
| 10-11 AM | Repository, empty app, live link | Opens on a phone |
| 11 AM-2 PM | Spoken count, matching code with tests | A spoken count becomes a correct list |
| 2-6 PM | Bill photo, three-way match | Both lists work on the live link |
| 6-9 PM | Orb and delivery twin | Missing packs show as outlines |
| 9-11 PM | Supabase, ask your bills | Answers show their source |
| 11 PM-2 AM | Phone call | Rings a team phone |
| 2-5 AM | Tests, cheap phone, weak internet | Results written in section 10 |
| 5-8 AM | Video, README, freeze | Both ready |
| 9 AM | Submit | Links open in a private window |

**If late, cut in this order:** 7, then 6. Never cut features 1 to 4.

## 10. Test results

**Automatic tests:** 30 pass (`npm test`). They cover number words, spoken counts, name matching, missing packs, rate rises, boxes, free packs, wrong sums and unreadable values.

**First real calls, 24 December.** One try each, so these are not accuracy figures.

| Step | Service | Result | Time |
|---|---|---|---|
| Bill photo | Gemini 3.5 Flash-Lite | All 3 lines and the total correct | 3.8 s |
| Speech to text | Sarvam Saaras v4 | "Surf 18, Maggi 40, Parle-G 24" exact | 0.6 s |
| Text to speech | Sarvam Bulbul v3 | Played in the browser | 1.7 s |

The bill was our clean printed sample. The speech was a computer voice, not a person in a shop. Gemini 3.8 Flash timed out in our tests, so it is only the backup.

**Full flow in the browser:** sample count, real bill reading, result, a missing number asked for, a correction ("18 nahi 20"), and "haan" to save. All worked.

**Not tested yet:** a real person's voice through the microphone, shop noise, a photographed paper bill, a cheap Android phone, an iPhone.

## 11. Owner proof

None yet. Use the answers from `Shop-Visit-Sheet.pdf`.

## 12. Real or mocked

| Part | State |
|---|---|
| Spoken count, bill reading, spoken result | Real |
| Matching, sums, rate comparison | Real, in tested code |
| 3D scale | Real, drawn from the delivery's data |
| Shop, supplier, items, past bills, sample bill | Sample data |
| Saving | Real, but only in this phone's browser |
| Ask your bills, supplier phone call, incoming stock, customer feedback | Not built |
| Supabase | Not connected |

## 13. Decisions

| Date and time | Decision | Reason |
|---|---|---|
| 24 Dec, morning | Lead with count against bill | Khata apps are crowded and overlap with our earlier project, Galla |
| 24 Dec, 9:36 AM | No code before 10:00 AM, including uncommitted code | Event rule 6 and the "not allowed" list; disqualification is final |
| 24 Dec, 10:15 AM | Next: incoming stock, bill dues and customer feedback, all linked to a checked delivery | The team wants a complete loop. They must feed the main flow, not become separate apps |
| 24 Dec, 9:40 AM | 3D must show real delivery data | Decoration alone would slow cheap phones |

## 14. Commit rules

- Small commits, each one a real change, made when the work is done.
- Real times only. Never backdate or change a commit time.
- No AI co-author line, as the team prefers. The event allows AI coding assistants. If a judge asks, say openly that one was used.
- No code copied from Galla.
