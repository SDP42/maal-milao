# Reports

Start with the [self-review](SELF-REVIEW.md) if you want to know what is weak, or the [technical report](TECHNICAL-REPORT.md) if you want to know how it works.

| Report | Answers |
|---|---|
| **In one document each, as PDF** | |
| [Project report](../public/reports/Maal-Milao-Project-Report.pdf) | What is it, for whom, how well does it work, and what is not proved? |
| [Technical documentation](../public/reports/Maal-Milao-Technical-Documentation.pdf) | How does it work inside? |
| **The product** | |
| [USER-GUIDE.md](USER-GUIDE.md) | How does a shopkeeper use it? |
| [BUILD-REPORT.md](BUILD-REPORT.md) | What was built, tested and decided, in full? |
| [RESEARCH.md](RESEARCH.md) | What did we read, and what did it change? |
| [SELF-REVIEW.md](SELF-REVIEW.md) | What would a strict judge ask, and what is still weak? |
| **The AI** | |
| [MODELS.md](MODELS.md) | Which models are used, and what happens without them? |
| [ACCURACY.md](ACCURACY.md) | How often is each part right, and how was that measured? |
| [MODEL-CARD-SPEECH.md](MODEL-CARD-SPEECH.md) | How was our own hearing model trained, and where does it fail? |
| [DATA-CARD.md](DATA-CARD.md) | Where does every piece of data come from? |
| [RESPONSIBLE-AI.md](RESPONSIBLE-AI.md) | What can go wrong, and who is protected how? |
| [LANGUAGES.md](LANGUAGES.md) | What works in which language? |
| **The engineering** | |
| [TECHNICAL-REPORT.md](TECHNICAL-REPORT.md) | How do the parts fit together? |
| [TEST-REPORT.md](TEST-REPORT.md) | What was tested, and what was not? |
| [PERFORMANCE.md](PERFORMANCE.md) | How fast is it? |
| [SECURITY.md](SECURITY.md) | How is it protected? |
| [PRIVACY-AND-SAFETY.md](PRIVACY-AND-SAFETY.md) | Where does people's data go? |
| [COST-AND-SCALE.md](COST-AND-SCALE.md) | What does it cost to run? |
| [SETUP.md](SETUP.md) | How do I run it? |
| [PHONE-SETUP.md](PHONE-SETUP.md) | How are Supabase, ElevenLabs and calls connected? |
| [THIRD-PARTY.md](THIRD-PARTY.md) | What did we use from others, and under which licence? |

Every figure in these reports was measured by us, or its source is named. What we did not measure is marked as not measured.

The two PDFs are built from plain text by `python3 scripts/reports/build.py project` and `python3 scripts/reports/build.py technical`. This needs Google Chrome and Node.js.
