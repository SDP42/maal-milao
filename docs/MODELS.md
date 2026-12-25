# Models used

Every model in the app, what it does, and what happens without it. Scores are in [ACCURACY.md](ACCURACY.md).

## Made or trained by us

| Model | Job | Runs on | Trained on |
|---|---|---|---|
| Question classifier (softmax over letter groups) | Recognises common shop questions | The phone | Example questions we wrote |
| Four sales forecasters: last week repeated, weekday average, ridge regression, small neural network | Say what will sell. They compete, and the best on earlier weeks is used | The phone | Made-up sales for the sample shop, or the owner's own sales |
| Hindi shop hearing | Hears Hindi counts and commands without internet | The phone | Computer-made speech, see [its model card](MODEL-CARD-SPEECH.md) |

The hearing model is not made from nothing. It is an open model that we trained further and made smaller.

## Used as a service

| Model | Job | If it is missing |
|---|---|---|
| Sarvam `saaras:v4` | Hears speech in Indian languages | Gemini hears |
| Sarvam `bulbul:v3` | Speaks 11 languages | The phone's own voice, or text |
| Gemini `3.5-flash-lite`, then `3.1-flash-lite`, then `3-flash-preview` | Reads bills and packets, chooses lookups, hears as a backup | The next one is tried, then rules on the phone |
| Gemini embeddings, 768 numbers each | Search of complaints and the guide by meaning | Search by spelling |
| Gemini `3.5-transcribe` | Hears when the first Gemini model is busy | The other two Gemini models |
| Gemini `3.8-flash-lite-tts`, then `3.8-flash-tts` | Can speak 17 languages when the phone has no voice for them. We tried 9 | Text on screen |
| ElevenLabs agent | An optional live conversation | Munshi's own voice |

**On 24 December our Sarvam credit ran out.** Hearing on the live site is by Gemini and speaking is by the phone's own voice, then Gemini's.

## Used only while building

| Model | Job |
|---|---|
| `ARTPARK-IISc/whisper-tiny-vaani-hindi` (Apache 2.0) | Starting point of our hearing model |
| Kokoro-82M (Apache 2.0) | Spoke the practice sentences |
| Piper voices `rohan` and `priyamvada` | Spoke the test sentences only |
| Gemini (`3.5-flash-lite`, `3.5-flash`, `3.6-flash`, `2.5-flash`) and an AI coding assistant | Translations of the app's lines |

## Embedding models we compared

30 unseen questions. How often the right guide entry came first, and in the top three:

| Model | First | Top three |
|---|---|---|
| **Gemini embedding (used)** | 29 | 30 |
| EmbeddingGemma 300M (309 MB) | 28 | 29 |
| multilingual-e5-small | 23 | not kept |
| multilingual MiniLM | 16 | not kept |

EmbeddingGemma is open and nearly as good, but 309 MB is too much for a cheap phone.
