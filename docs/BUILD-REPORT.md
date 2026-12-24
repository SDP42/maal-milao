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

- **Voice comes first.** The home screen is one large orb that listens, thinks and speaks. Its movement follows the real microphone level.
- **The orb becomes the delivery.** As the owner counts, packs land on a 3D shop counter.
- **The key moment:** when the bill is read, packs that were billed but not counted appear as glowing empty outlines, and the app says "Rukiye".
- **Realistic look:** shop counter, soft daylight, cardboard and shrink-wrapped packs, contact shadows. Pack designs are our own, not brand logos.
- **Cheap phones:** a flat 2D view replaces 3D on weak devices and for reduced motion. The voice flow never waits for 3D to load.
- Every spoken line also appears as text, with large buttons.

The twin shows the *recorded* delivery. It is not a live camera view, and we will describe it that way.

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

None yet. Record the sample size, the first score before any fixes, speed and cost.

## 11. Owner proof

None yet. Use the answers from `Shop-Visit-Sheet.pdf`.

## 12. Real or mocked

| Part | State |
|---|---|
| Everything | Not built |

## 13. Decisions

| Date and time | Decision | Reason |
|---|---|---|
| 24 Dec, morning | Lead with count against bill | Khata apps are crowded and overlap with our earlier project, Galla |
| 24 Dec, 9:36 AM | No code before 10:00 AM, including uncommitted code | Event rule 6 and the "not allowed" list; disqualification is final |
| 24 Dec, 9:40 AM | 3D must show real delivery data | Decoration alone would slow cheap phones |

## 14. Commit rules

- Small commits, each one a real change, made when the work is done.
- Real times only. Never backdate or change a commit time.
- No AI co-author line, as the team prefers. The event allows AI coding assistants. If a judge asks, say openly that one was used.
- No code copied from Galla.
