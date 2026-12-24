# Research and sources

What we read, and what each thing changed in the app. Read on 23 and 24 December 2026.

## The problem

**Not proven by us yet.** We have no measured figure for how often a delivery comes short, or what it costs a shop. Shop visits are still to be done. The app's own figure, a bill cut from ₹3,196 to ₹2,946, is from our sample.

## Other apps

Shop apps we looked at can record a supplier's bill from a photo. We found no mention of checking that bill against goods counted aloud at the door. We may have missed one, so we do not claim to be the first.

## What changed the app

| We learned | So we |
|---|---|
| Food licence limits changed in April 2026 | Check shop rules at the source before adding them |
| Nobody has published how much kirana sales rise at each festival | Start at +25%, call it an assumption, and learn from the shop's own sales |
| Speech tools make more mistakes with some speakers than others | Report each test voice apart, and say that no real shop voice is tested |
| Judges check claims against the code | Keep every claim in this folder to what the code does |
| AI guidelines favour small models and human control | Trained a small model for the phone, and kept "haan" |

## Sources

- [DPDP Rules 2025, government note](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)
- [India AI Governance Guidelines, government note](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/feb/doc2026215790801.pdf)
- [OWASP Top 10 for LLM Applications 2026](https://genai.owasp.org/top-10-for-llm-applications-2026/)
- [How to write a model card, Hugging Face](https://huggingface.co/docs/hub/en/model-card-annotated)
- [Uneven errors between speakers, Bisani and Ney](https://typeset.io/pdf/bootstrap-estimates-for-confidence-intervals-in-asr-4a0uu8tnh9.pdf)
- [What hackathon judges score](https://dev.to/kurbaitaev/what-judges-actually-score-notes-from-a-year-of-hackathon-judging-3p4l), [and what a reviewer learned](https://dev.to/amising6/what-i-learned-after-reviewing-many-ai-and-developer-projects-as-a-hackathon-judge-2g06)
- [Sarvam speech reference](https://docs.sarvam.ai/api-reference-docs/speech-to-text/transcribe)
- Each festival and match date has its own link in [`src/lib/shop/events.ts`](../src/lib/shop/events.ts).
