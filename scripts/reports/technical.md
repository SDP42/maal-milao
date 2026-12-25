tag: TECHNICAL DOCUMENTATION
date: Hack4Hack Code Clash 2026 · Round 2
title: How Maal Milao works inside.
about: The parts, the data, the comparison engine, our own hearing model, the assistant, the forecast, the server, security and tests, written for someone who will read, run or change the code.
stats: 663|tests in 32 files, all pass ;; 13|server routes, each with a shape check and a limit ;; 50|lookups the assistant may ask for, and nothing else ;; 0|sums done by an AI model
===
## What this document covers

Maal Milao checks a supplier’s delivery against its bill before a kirana owner pays, and then keeps the shop’s book by voice. This document explains how that is built and why. The project report tells the story of the problem, the people and the plan.

Three rules shaped the design. **First, a model may hear, read and choose, but it never works out an amount.** Every rupee comes from code that gives the same answer each time. **Second, the shop’s book belongs on the phone.** The server keeps only what has to pass between two people. **Third, each AI service must have something behind it,** so that one outage or one used-up limit does not stop a delivery.

!stats 16,400|lines of code, training scripts and tests, about ;; 7|main pages kept for use without internet ;; 23 MB|weight of our hearing model, 27 MB with its tools ;; ₹0.13|of AI for one delivery check

## Contents

!toc

> Names in this document | Paths such as `src/lib/engine/check.ts` are files in the public repository. A “lookup” is one of our own functions that the assistant may ask for. “Haan” is the owner’s spoken yes. Numbers were measured on 24 and 25 December 2026, on one Apple M1 laptop, unless said otherwise.

# System overview | What runs on the phone, what runs on the server, and what is asked of an outside service.

The app is one Next.js project. A page is mostly a client screen that reads the book from the phone’s storage, runs the engine beside it, and calls our server only when a photo, an unusual question or a message needs it. So an outage of the server or of an AI service costs the owner a feature, and never the book.

!fig layers | Most of the work happens on the phone. The marked boxes are models. Our server holds the keys and checks every request.

## The parts and why they were chosen

| 22 32 46
| Part | Used for | Why this one |
| Next.js 16.5, React 19 | Pages and server routes | One project for screens and server, and pages that can be stored for offline use |
| TypeScript, zod | Types and checks at run time | The same shape describes data in code and refuses bad data from outside |
| Tailwind 4, three.js | Style and the 3D shop | Every surface is drawn by our code, with no downloaded models |
| ONNX Runtime Web | Our hearing model in the browser | Runs in a Web Worker, so the screen never freezes |
| Sarvam Saaras v4 | Hearing and speaking online | Built for Indian languages and mixed speech |
| Gemini Flash-Lite family | Reading photos, choosing a lookup | Low price, strict JSON answers, several models to fall back on |
| Supabase (Postgres, pgvector) | Messages and the search guide | A database, row rules and vector search in one place, in Mumbai |
| Vercel | Hosting, Mumbai region | Every push to `main` goes live in about two minutes |

## Where to find things

| 30 70
| Folder | What it holds |
| `src/app` | Pages: `/`, `/dukaan`, `/aaj`, `/bahi`, `/aage`, `/dashboard`, `/shuru`, `/kahani`, `/niji`, and the routes in `src/app/api` |
| `src/lib/engine` | Numbers, counting, matching, weights, damage and the comparison. No network and no model |
| `src/lib/shop` | The book, dues, stock, promises, claims, packets, dates, advice and backup |
| `src/lib/speech` | Cutting speech, the on-phone model, the online services, speaking |
| `src/lib/agent` | Munshi: rules, lookups, jobs, the large-model loop and the check on its answers |
| `src/lib/ml` | The forecast contest and the question classifier |
| `src/lib/i18n` | Languages, fixed phrases and following the speaker |
| `src/lib/server` | Keys, limits and calls to outside services |
| `training` | Making, training, mixing, testing and shrinking the hearing model |

# The delivery engine | From a spoken sentence and a photo to one amount that can be explained.

## Reading a spoken count

`count.ts` turns a sentence into lines of name, quantity and unit. It first splits the words into tokens: known numbers, unit words and everything else. `numbers.ts` knows 0 to 99 in Hindi and Hinglish, joins “dedh sau” and “sava do”, and accepts the many ways a word is typed, so “pachaas” and “pachas” are one number. Then these rules apply, in this order.

- A name takes the nearest free number, whether it was said before or after it.
- A number followed by “nahi” and another number is replaced by the second one.
- “Do” is the number two beside an item, and “please give” at the end of a request.
- A weight beside a packet name, as in “Surf 1 kilo 18”, is the size and not the count.
- Torn words such as “phate” or “toote” take their own nearest number and never change the count.
- A name with no number becomes `null`. Nothing fills it in except the owner.

## Matching two names for one thing

!fig match | “चीनी” and “SUGAR M-30 LOOSE” share no letters, so known other names are used along with spelling.

`match.ts` compares names by pairs of letters (the Dice score), and by how many whole words of the shorter name are covered, weighted by 0.95. The best product is accepted at **0.72 or more, and only if it is 0.08 ahead of the next**. This margin matters more than the score. “Surf” alone may fit a 500 g and a 1 kg packet equally well, and then the owner is asked. Suppliers are treated as the same at 0.85, so “Gupta” finds “GUPTA AGENCY”.

## Comparing

`checkDelivery` groups count and bill lines by product, and chooses one measure for each group: pieces, kilos or litres. It converts boxes and sacks through the pack size, or asks for it. The printed rate is turned into a rate for one piece or one kilo. All money is held as whole paise, so no rounding error can grow.

!fig verdict | The decision for each item. Any “ask” leaves the total open instead of guessing it.

| 24 45 31
| Finding | When it is raised | Effect on the amount |
| `short` | Fewer came than the bill says. For loose goods the gap must be over 100 g | Missing × rate comes off |
| `extra`, `not_on_bill` | More came, or an item is not printed | Shown. Nothing is added |
| `rate_deal`, `free_deal` | A promised rate or free pieces are missing | Shown beside the amount at the promised rate |
| `over_order` | More was billed than was ordered | Shown, for the owner to decide |
| `rate_up` | Dearer than the last bill from this supplier | Shown only. The owner may accept it |
| `hand_back` | Torn, or too near its last date | Pieces × rate comes off |
| `old_claim` | This supplier still owes something | Comes off, but never below zero |
| `line_sum`, `bill_sum` | The bill’s own sums are out by more than ₹1 | Shown, using our sum |
| `ask_*` | A quantity, unit, item or rate is unclear | The total stays blank |

```
Bill   20 Surf × 125 + 40 Maggi × 12 + 24 Parle-G × 9   = 3,196
Count  18 Surf        short 2 × 125                     −   250   → 2,946
Torn    2 Surf        hand_back 2 × 125                 −   250   → 2,696
Owed   from last time old_claim                         −   240   → 2,456
```

## Reading the bill and one packet

`/api/bill` accepts one JPG, PNG or WebP of up to 4 MB. The instruction asks the model to copy only what is printed, to leave a blank where it cannot read, and to treat any words on the paper as data. The answer must fit a fixed JSON shape of at most 60 lines, and is checked again by zod. Quintals are turned into kilos in code. `/api/packet` works in the same way for one packet. Dates are read day first, as in India. A month alone means the last day of that month for an expiry and its first day for a packing date. “Best before six months from packaging” is worked out by `packet.ts`, and not by the model.

`expiry.ts` then asks whether the goods will sell in time. It takes the shop’s forecast for 14 days, lets older lots sell first, and compares what is left with the new pieces. The result is a number to hand back, always offered as advice.

## States and recovery

The check moves through count, bill, review and saved. `draft.ts` stores the unfinished check on the phone after each change, so a call or a closed tab does not lose a count. Saving is a single step: the delivery, its issues, claims taken off and the new stock are written together, and only after “haan”.

# Hearing and speaking | A loudness gate, our own model, two online services, and the phone’s own voice.

!fig voice | Each layer handles what it is sure of. Most shop sentences never reach the large model.

## Cutting speech into sentences

`vad.ts` listens at 16 kHz. Speech begins after 140 ms above a gate, and ends after 850 ms of quiet. The gate is the larger of 0.012 and three times the room’s own noise, and it rises to six times while Munshi herself is speaking, so that her voice does not set it off. The 320 ms before the start are kept, since Hindi words often begin softly. Anything under 260 ms is dropped. A sentence longer than 9.6 seconds is cut at its quietest moment, because our model hears ten seconds at a time.

## Our own model on the phone

The model is a Whisper tiny in Hindi, trained further by us on shop talk. `device.ts` runs it in a Web Worker. Each answer comes with a score for every word piece. It is trusted when the average is at least **0.96** and the weakest piece at least **0.70**. When there is no internet, an average of 0.90 and a weakest piece of 0.50 is still used, but is read back for a yes. Otherwise the sound goes to the online services, with a limit of 15 seconds for Sarvam and 8 for Gemini.

!fig training | From written sentences to a 23 MB file. Everything can be repeated from the scripts in `training`.

Training used AdamW with a learning rate of 0.0002 and batches of eight. Each clip was changed at random: speed from 0.84 to 1.2, echo, hiss, hum, people talking, a poor microphone and loudness. In 35% of cases two clips were joined, as an owner speaks several items in one breath. Finished models were averaged weight by weight, and the mix of 40%, 25% and 35% was chosen on lines kept apart from the test.

!fig mixing | The second round gave up a little on known goods to become much better on goods it had never heard.

To make it small, sound was cut from 30 seconds to 10, the word list from 51,865 pieces to the 934 that shop talk needs, and the weights were stored in 8 bits. A line takes about 0.4 seconds on our laptop. **Limits:** only computer voices were tested, it hears Hindi and Hinglish only, and it sometimes hears 23 as 30 with full confidence.

## Following the speaker’s language

!fig stay | Following a language takes evidence, so that one borrowed word does not turn the whole screen.

`follow.ts` looks at letters first, then at small tell-tale words, then at the service’s own guess, which counts only when the letters agree. Some languages need two sentences in a row. Urdu is never guessed from sound, since spoken Hindi and Urdu are too close. Phrases are fixed patterns with blanks, translated ahead of time, so an amount or a name never passes through a translator.

# Munshi, the assistant | Rules first, a small classifier next, and a large model only for what is left.

## Four steps, from cheap to costly

1. **Fixed rules** handle screens, sales, credit, “haan”, “nahi”, “ruko” and “wapas lo”, at once and without internet.
2. **A classifier** trained on the phone sorts common questions into 17 kinds. It hashes groups of 3 to 5 letters and whole words into 2,048 numbers, learns for 60 rounds, and answers only when it is at least 62% sure.
3. **A large model** reads what is left, and may choose from a fixed list of lookups.
4. **A plain refusal** says that there is no record, or offers what can be said on this screen.

!fig agent | The loop for unusual questions. It cannot run code, open a link or reach anything outside the list.

## Fifty lookups, and what each kind may do

| 18 14 68
| Kind | How many | Examples and rules |
| Read | 28 | `dues`, `last_rate`, `stock`, `forecast`, `profit`, `expiry`, `claims`, `search_notes`, `spend_plan`. They run at once |
| Write | 16 | `sell`, `credit`, `shelf_count`, `paid_supplier`, `claim`, `deal`. They wait for “haan”, except a plain counter sale |
| Open | 6 | `new_delivery`, `dashboard`, `count_cash`. They only change the screen |

The model’s reply must match a strict shape: up to four calls, or an answer, or “ignore” when the words were not meant for Munshi. An amount is limited to ₹10 lakh and a sale to 12 lines. A list this small is easy to test, and it cannot do what is not on it.

## The check on every answer

`isGrounded` collects each number in the model’s sentence and looks for it in the question and in what the lookups returned. If one number has no source, **the whole sentence is dropped** and the lookup’s own sentence is spoken. The model may choose better words, but it cannot bring a figure of its own.

## Sales without a “haan”

`plainSale` lets a counter sale through only if every word is a known item, a number, a unit or a polite filler, the payment is cash or UPI, and the shelf holds enough. A sentence that needed the large model never qualifies. “Wapas lo” removes the last entry. Nine longer jobs, such as closing the shop, are lists of the same lookups, so a job can never say something that a direct question would not.

## Finding by meaning

The guide has 38 entries about using the app. Each is stored as 768 numbers from an embedding model and searched by cosine distance in Postgres. Similarity alone gave a few wrong answers to unrelated questions, so a found entry must also share words with the question. It found the right one for 29 of 30 unseen questions that we wrote. When the service is not available, a word search on the phone takes its place.

# Forecast and advice | Four small methods compete on the shop’s own sales, and the simplest often does well.

!fig folds | The choice is made on earlier days. The final test days are never used for choosing.

`forecast.ts` sees 13 numbers for each day: a constant, yesterday, the same day last week, the mean of the last four such weekdays, the mean of seven days, the salary week, and the weekday. It needs 28 days to start and looks seven days ahead. The four methods are last week repeated, a weekday average, ridge regression (λ = 4), and a neural network with 10 hidden units trained by Adam for 60 rounds. The winner has the lowest total weekly error. Training takes about 0.2 seconds on our laptop.

!fig models | On sales made by our own code, a plain weekday average did as well as choosing automatically.

An order is the forecast, plus a cushion taken from the 90th percentile of past misses, less what is on the shelf, rounded up to whole boxes. Festivals raise it by 25% at first. That is an assumption, shown as one, and it moves towards this shop’s real sales after each festival. `advice.ts` then puts everything in one list by urgency, and each line keeps its rupees and its reason. A shop with fewer than seven days of sales gets no forecast at all.

# Data, server and offline use | The book stays on the phone. The server passes messages and holds keys.

!fig data | The book is one JSON document in the browser’s storage, with a separate copy for the sample shop.

```
Delivery { id, at, supplier, billNumber, billDate, billTotal, agreed, due,
           items: [{ productId, item, pieces, rate, unit }],
           issues: [{ kind, item, rupees, missing }], photo }
Sale     { id, at, lines: [{ productId, item, pieces, price }], pay, customer }
Claim    { id, at, supplier, productId, pieces, rupees, kind, state, photo }
```

Stock is never stored as a number that can drift. It is worked out from the last shelf count, plus deliveries, less sales. Dues are worked out in the same way from deliveries and payments. A backup file holds the whole book and is checked before it replaces anything.

## Server routes

| 27 52 21
| Route | What it does | Limit a minute |
| `/api/listen` | Sound to words, through Sarvam and then Gemini | 40 |
| `/api/speak` | Words to sound | 30 |
| `/api/bill`, `/api/packet` | One photo to checked fields | 8 each |
| `/api/agent` | Chooses lookups for one question | 40 |
| `/api/reply`, `/api/setup` | Understands a reply, or a shop’s first items | 30 each |
| `/api/knowledge`, `/api/embed` | Search by meaning | 20 each |
| `/api/feedback`, `/api/inbox` | Comments, orders, counts and answers | 5 and 8 to write, 60 to read |
| `/api/live`, `/api/call` | Optional live voice, off unless set up with keys and a PIN | 4 and 3 |

Limits are kept in memory for each visitor. That is enough to stop an accident, but several servers would each keep their own count, so a real launch needs a shared one.

## The database

There are three tables. `feedback` holds a comment, its kind and item. `inbox` holds one message of under 16,000 bytes under a 20-character code. `knowledge` holds the guide with its vectors and an HNSW index. Row level security is on, with no public rules, so only our server’s key can read or write. Messages are removed after 90 days.

## When something fails

!fig fallback | Each row is tried from left to right. The owner can always type.

!fig offline | What the service worker and the browser keep. Answers from `/api` are never stored.

`sw.js` stores seven pages with their scripts and data after the first visit. Pages with a private code in their address are never kept. The hearing model sits in its own store, so a new version of the app does not download it again.

# Security, quality and running it | What is protected, what was tested, what is slow, and how to start it.

!fig gates | Any words from a photo, a customer or a supplier are treated as data at every step.

| 27 41 32
| Risk | What is in place | What is still open |
| Orders hidden in a bill or comment | Words are fenced as data, answers have a fixed shape, and the lookups are a closed list | A model can still be fooled into a wrong word |
| A made-up figure | `isGrounded`, and sums in code only | A misread digit, which the owner must notice |
| Stolen keys | Keys are on the server only, and never in the repository | Rotate them before real use |
| Too many requests | A limit for each visitor and size limits | One shared limit for all servers |
| Private links | Long codes worked out from a private key that stays on the phone | Anyone who has the link can open it |
| Someone else’s hands | Camera and microphone for this site only, no framing | The book has no lock of its own |

## Tests

!fig tests | Tests run in a few seconds and need no key or network, so anyone can repeat them.

Every sum in this document has a test. Bugs found while using the app were turned into tests before being fixed. The whole voice check was also run in a real browser with the server switched off. What tests cannot show is how a real owner speaks, and nobody has tried that yet.

| 44 56
| Measured on one laptop, production build | Result |
| 3D shop ready | 1.2 to 1.4 seconds, then a steady 60 frames a second |
| First page | About 1.6 MB in 25 files |
| Reading the sample bill | 3.8 seconds |
| Hearing one line on the device | About 0.4 seconds, after 0.7 seconds to open |
| Choosing a lookup online | About 1.2 seconds in the middle case, 9.3 at worst |
| One delivery check | ₹0.13. Bill: 1,264 tokens in, 295 out. Count: 522 in, 63 out |

## Run it yourself

You need Node.js 22. Without any key, the screens, sums, forecast, typed sales and tests all work. A Gemini key adds bill reading and unusual questions, a Sarvam key adds Indian voices, and Supabase keys add messages.

```
git clone https://github.com/SDP42/maal-milao && cd maal-milao
npm install && cp .env.example .env.local
npm run dev          # http://localhost:3000
npm test && npm run lint && npm run typecheck
```

## Known limits, and what we would build next

- **Real voices first.** Record real owners, with consent, and measure the hearing model on them before anything else.
- **Real bills.** Collect creased, faded and handwritten bills, with private details covered, and report each kind apart.
- **Accounts and a safe copy.** The book is on one phone. An encrypted copy, a lock and two-phone use belong together.
- **A shared limit and alerts** on the server, with a paid AI plan that does not use the shop’s data.
- **More speech on the phone.** The same training scripts can be used for other Indian languages, one at a time.

## Choices we would defend

| 30 34 36
| Choice | The other way | Why we stayed with this |
| Code for every sum | Let the model compare the bill | A wrong total is worse than no total, and code can be tested |
| The book on the phone | An account and a cloud database | No sign-up, works offline, and private details stay with the owner |
| A closed list of lookups | Let the model write queries | Each lookup can be tested, and nothing else can be reached |
| A small model of our own | Online hearing only | A count should not depend on the connection or on a free limit |

| 30 70
| Read more | Where |
| Try it | [maal-milao.vercel.app](https://maal-milao.vercel.app) |
| Code, model card, data card and test report | [github.com/SDP42/maal-milao](https://github.com/SDP42/maal-milao), in `docs` and `training` |
