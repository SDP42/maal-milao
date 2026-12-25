# Technical report

How Maal Milao is built, and why. Scores are in [ACCURACY.md](ACCURACY.md).

## 1. The main idea in one picture

```mermaid
flowchart LR
  A[Owner counts aloud] --> B[Speech to words]
  C[Photo of the bill] --> D[Bill to lines]
  P[Photo of one packet] --> E
  B --> E[Our own code compares count, bill, last rate, promise and old dues]
  D --> E
  E --> F[Speaks and shows what does not match]
  F --> G{Owner says haan}
  G -->|yes| H[Saved in the shop's book]
  G -->|no| A
```

AI only turns speech and photos into words. Every sum and every decision about a mismatch is ordinary, tested code in `src/lib/engine`.

## 2. The parts

```mermaid
flowchart TB
  subgraph Phone["Phone or laptop browser"]
    UI[Screens and 3D shop]
    BOOK[(The shop's book, saved in the browser)]
    ENG[Matching, sums, forecast]
    INT[Small question classifier]
    EAR[Our own Hindi hearing model, optional]
  end
  subgraph Server["Our server routes on Vercel, Mumbai"]
    API[Checks, request limits, keys]
  end
  UI --> ENG --> BOOK
  UI --> INT
  UI -. if switched on .-> EAR
  UI --> API
  API --> SAR[Sarvam: hearing and speaking]
  API --> GEM[Gemini: bills, hearing backup, choosing lookups]
  API --> SUP[(Supabase, Mumbai: messages and guide)]
  UI -. optional .-> EL[ElevenLabs voice agent]
```

| Part | Made with | Where in the code |
|---|---|---|
| Screens | Next.js 16, React 19, TypeScript | `src/app`, `src/components` |
| 3D shop | Three.js, with textures painted by our own code | `src/components/world` |
| Counting, matching, comparing | Our own code | `src/lib/engine` |
| Shop book, dues, profit, stock | Our own code | `src/lib/shop` |
| Forecast and question classifier | Our own code, trained in the browser | `src/lib/ml` |
| Munshi, the assistant | Fixed lookups, our own rules, Gemini | `src/lib/agent` |
| Hearing on the phone | Our trained model with ONNX Runtime Web | `src/lib/speech/device.ts`, `public/ears`, `training` |
| Languages | Translated patterns, following the speaker | `src/lib/i18n`, `public/lang` |
| Server routes | Next.js route handlers, checked with zod | `src/app/api` |
| Shared messages, guide search | Supabase Postgres with pgvector | `supabase/migrations` |

## 3. What happens to one spoken question

1. The phone listens for loudness and cuts out one sentence.
2. The sound becomes words. If "Phone par hi suno" is on, our own model hears first, and its answer is used only when it is sure. Otherwise the online service hears, and also says which language it was.
3. Fixed rules on the phone try first: screens, sales, "haan", "ruko". Then a small classifier tries the common questions, and answers only when it is at least 62% sure.
4. If neither is sure, Gemini may choose from a fixed list of lookups, for up to three rounds. It sees only what a lookup returned, never the whole book.
5. The answer is refused if it contains a figure that no lookup returned. The lookup's own sentence is used instead.
6. The answer is shown and spoken in the language of the question.
7. Anything that changes the book waits for "haan". The one exception is a clear cash or UPI sale, which "wapas lo" removes. This can be switched off.

## 4. Server routes

| Route | Does | Limit for one visitor, each minute |
|---|---|---|
| `/api/listen` | Speech to words | 40 |
| `/api/speak` | Words to speech | 30 |
| `/api/bill` | Bill photo to lines | 8 |
| `/api/packet` | Packet photo to what is printed on it | 8 |
| `/api/agent` | Chooses lookups | 40 |
| `/api/setup` | Reads shop items from a long sentence | 30 |
| `/api/reply` | Reads a supplier's reply | 30 |
| `/api/knowledge`, `/api/embed` | Search by meaning | 20 |
| `/api/feedback`, `/api/inbox` | Messages from customers, helpers and suppliers | 5 and 8 to write, 60 to read |
| `/api/live`, `/api/call` | Starts the ElevenLabs agent or a phone call, with a PIN | 4 and 3 |

Every request is checked for shape and size before it is used. The limits live in one server's memory, so they slow misuse but are not a hard cap.

## 5. Where data lives

- **On the phone:** the book, prices, bills, credit, promises, claims with their photos, a half-done delivery and settings.
- **In Supabase:** customer comments, customer orders, helper counts and supplier answers, under a code made from the shop's private key. Also the 38 guide entries.
- **Nowhere:** our server does not save audio, bill photos or packet photos. Google and Sarvam handle them under their own terms.

## 6. When something fails

| What fails | What the app does |
|---|---|
| Sarvam has no credit | Gemini hears. The phone's own voice speaks, or Gemini's if the phone has none for that language. Sarvam is tried again after ten minutes |
| No internet, and our own model is only fairly sure | The line is read back and waits for a clear "haan". Nothing is written by itself |
| A Gemini model is busy | Two more models are tried |
| All AI is unavailable | Hindi speech is heard on the phone, if that is switched on. Typed questions use rules on the phone. A bill photo gives a clear error |
| The sample bill cannot be read live | A saved reading is used, and the screen says so. A person's own photo never does this |
| No internet | The screens and the book still open |
| No 3D support, or a weak phone | A still picture |

## 7. Choices we made

The full list with times is in [BUILD-REPORT.md](BUILD-REPORT.md), section 13. The three that matter most:

- **AI never does sums.** A wrong total would destroy trust, and code can be tested.
- **Translate patterns ahead of time.** Live translation could change an amount or reverse who owes whom. It did in our first try.
- **Keep the book on the phone.** No login is needed, and less private data leaves the shop. The cost: a lost phone loses the book.
