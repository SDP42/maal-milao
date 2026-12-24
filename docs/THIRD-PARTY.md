# What we used from others

## In the live app

| Package | Version | Licence |
|---|---|---|
| Next.js | 16.5.3 | MIT |
| React and React DOM | 19.3.1 | MIT |
| Three.js | 0.188.0 | MIT |
| React Three Fiber, Drei | 9.8.2, 10.7.9 | MIT |
| supabase-js | 2.121.0 | MIT |
| ElevenLabs React | 1.26.8 | MIT |
| zod | 4.6.7 | MIT |
| qrcode | 1.5.4 | MIT |
| ONNX Runtime Web (runs our hearing model) | in `public/ears` | MIT |
| Fonts: Anek Devanagari, Yatra One | | Open Font License |

Building and testing also use TypeScript (Apache 2.0), Tailwind CSS, ESLint and Vitest (MIT).

## Models and speech

| What | Licence | Used for |
|---|---|---|
| [whisper-tiny-vaani-hindi](https://huggingface.co/ARTPARK-IISc/whisper-tiny-vaani-hindi), ARTPARK-IISc, from OpenAI Whisper | Apache 2.0 | Starting point of our hearing model |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | Apache 2.0 | Practice speech, and the voices in story mode |
| [FLEURS](https://huggingface.co/datasets/google/fleurs) Hindi, development part | CC BY 4.0 | Real people reading. A few clips for practice, others for checking |
| [Piper `rohan`](https://huggingface.co/rhasspy/piper-voices/raw/main/hi/hi_IN/rohan/medium/MODEL_CARD) | IIT Madras licence, linked on its card | Test speech only |
| [Piper `priyamvada`](https://huggingface.co/rhasspy/piper-voices/raw/main/hi/hi_IN/priyamvada/medium/MODEL_CARD) | CC BY-NC-SA 4.0 | Test speech only |

The two Piper voices were used only to test. Neither they nor their speech are in the app or this repository, and nothing was trained on them.

## Services

Sarvam, Google Gemini, ElevenLabs, Supabase and Vercel, each under its own terms.

## Made by us

All 3D shapes and surfaces, the sample shop, the sample bill and the shop's sales history. No code came from another team or from our earlier projects.
