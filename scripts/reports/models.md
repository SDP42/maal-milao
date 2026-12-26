tag: MODELS AND ACCURACY
date: Hack4Hack Code Clash 2026 · Round 2
title: Every model, and how accurate it is.
about: Which models Maal Milao uses, what each one does, the score we measured, what it was tested on, and how far to trust that score.
stats: 92.4%|known goods heard right by our own model ;; 17 / 38|questions the phone answers itself, none wrong ;; 14.4%|weekly forecast error, made-up shops ;; 29 / 30|guide searches right first time
===
## All models at a glance

**No score here comes from a real shop or a real person speaking shop Hindi.** The speech was made by computer voices, the sales by our own code, and the questions were written by us.

| 26 25 27 22
| Model | Job | Score we measured | Status |
| Our Hindi hearing model | Hears counts without internet | **92.4%** known goods, 53% new goods | In use, if turned on |
| Our question classifier | Knows common questions on the phone | Answers **17 of 38**, none wrong | In use |
| Our forecast, best of four | Says what will sell | **14.4%** weekly error | In use |
| Gemini 3.5 Flash-Lite | Chooses the right lookup | **38 of 44** (86.4%) | In use |
| Gemini 3.5 Flash-Lite | Reads bills | 3 of 3 lines and the total, one bill | In use |
| Gemini 3.5 Flash-Lite | Reads packets | All fields, one packet, once | In use |
| Gemini hearing | Hears speech online | Language right for 8 of 9 clips, twice | In use |
| Gemini embedding 001 | Finds the guide entry | **29 of 30** (96.7%) | In use |
| Gemini 3.8 Flash-Lite TTS | Speaks | No score, 9 languages tried | In use, as a backup |
| Sarvam Saaras v4 | Hears speech online | Not measured by us | Connected, no credit now |
| Sarvam Bulbul v3 | Speaks 11 languages | Not measured by us | Connected, no credit now |
| ElevenLabs agent | Optional live talk | Not measured by us | Optional |

> !Do not average these numbers | They measure different things. A higher figure is better for hearing and search. For the forecast, the figure is an error, so lower is better. There is no single “accuracy of the app”.

!fig scores | Tests with at least 30 cases. The bars belong to different tests, so do not rank them against each other.

## Contents

!toc

# Our hearing model | A small Hindi speech model that runs in the browser, with no internet.

It starts from the open model `ARTPARK-IISc/whisper-tiny-vaani-hindi`, built on OpenAI Whisper tiny. We trained it twice on shop sentences and made it small enough for a phone: 23 MB, plus 4 MB to run it. A line counts as right only when the app would write **the right item with the right number**.

## Final test, on two computer voices it had never met

| 34 24 16 13 13
| Test | Item and number right | Whole line right | Acts by itself | Right when it does |
| Quiet, 200 lines | **230 of 249 (92.4%)** | 179 (89.5%) | 160 | 153 (95.6%) |
| People talking behind, 200 lines | 215 of 249 (86.3%) | 165 (82.5%) | 141 | 136 (96.5%) |
| Goods never taught, 80 lines | 53 of 100 (53%) | 38 (47.5%) | 24 | 23 (95.8%) |
| Voice `rohan`, 100 of the quiet lines | 127 of 133 (95.5%) | 94 | 85 | 84 (98.8%) |
| Voice `priyamvada`, the other 100 | 103 of 116 (88.8%) | 85 | 75 | 69 (92.0%) |

“Acts by itself” means that the model was sure enough: 0.96 on average and 0.70 for its weakest word. Otherwise the sound goes to the online AI, or the owner is asked again.

## Before and after training

| 40 20 20 20
| Same test lines | Starting model | Round 1 | Final mix, in use |
| Words wrong, known goods | 51.5% | 2.0% | **3.8%** |
| Item and number right, known goods | Not measured | 96.0% | **92.4%** |
| Item and number right, new goods | Not measured | 16% | **53%** |
| Words wrong, real people, general Hindi | 44.7% (102 clips) | 95.1% (102 clips) | 71.2% (27 clips) |

Round 1 scored higher on known goods, but it turned unknown names into goods it knew. We gave up 3.6 points there to go from 16% to 53% on new goods, because every shop sells things we never listed.

> !Weak points | It hears general Hindi worse than the model it started from. It also mixes up numbers that sound alike, such as 23 and 30, even when it is sure. So every number is read back, and a delivery is saved only after “haan”.

# Our question classifier | It recognises common shop questions on the phone, at once and at no cost.

This is softmax regression over groups of letters. It chooses between 16 kinds of question, or “other”, and learns from example questions that we wrote. It answers only when it is at least 62% sure. We measured it again on 26 December, after adding examples that day.

| 52 20 28
| Result on 38 questions kept out of training | Count | Share |
| Answered by itself | 17 | 44.7% |
| Of those, wrong | **0** | 0% |
| Passed on to rules or Gemini | 21 | 55.3% |
| Best guess right, whether sure or not | 36 | **94.7%** |

It is careful on purpose. A wrong answer about money costs more than asking the larger model. One example added that day is close to a test question about Shree Traders, so read 94.7% with some care.

# Our sales forecast | Four small methods compete on past sales, and the best on earlier weeks is used.

The figure is the error in weekly sales, so **lower is better**. We tested on 20 made-up shops that were not used while building it, and measured again on 26 December.

!fig models | A plain weekday average did as well as our automatic choice.

| 40 20 40
| Method | Weekly error | Chosen in how many of 20 shops |
| Weekday average | 14.2% | 13 |
| **Automatic choice, in use** | **14.4%** | |
| Ridge regression | 14.4% | 2 |
| Neural network, 10 hidden units | 15.1% | 4 |
| Last week repeated | 16.5% | 1 |

| 62 38
| Other measures of the automatic choice | Result |
| Error for a single day | 27.0% |
| Worst of the 20 shops, weekly | 18.7% |
| Days when sales stayed under the upper limit we gave | 88.8%, the aim is 90% |

> !Made-up sales | Our own code made these sales, so the error in a real shop is unknown. It may well be higher.

# Gemini, the online models | They read, hear and choose. They never work out an amount.

## Choosing the right lookup

We asked 44 labelled questions in Hindi, Hinglish and English. **38 were right (86.4%).** Three of the six misses came from the free AI limit. The other three were right when asked again. We do not count those as right.

## Reading bills and packets

| 24 46 30
| Task | Result | Tested on |
| Bill, clean picture | 3 of 3 lines and the total | One printed sample |
| Bill, made worse | 3 of 3 lines and the total | The same picture: tilted, blurred, creased, darkened |
| Packet | Name, weight, MRP and dates | One packet we drew, once |

This shows that it works. **One bill cannot give an accuracy figure**, so we do not claim one.

## Telling the language

One computer-voice clip in each case: Gujarati, Marathi, Punjabi, Bengali, Malayalam, Tamil, Odia and two in Hindi. **8 of 9 were right, in two runs.** Odia was taken for Hindi. We used the same clips while improving it.

On 26 December we compared four models on two short clips, asking only for the exact words:

| 34 33 33
| Model | Gujarati clip | Marathi clip |
| Gemini 3.5 Transcribe | Right, own letters | Right, own letters |
| Gemini 3.1 Flash-Lite | Right, own letters | Right, own letters |
| Gemini 3 Flash Preview | Right words, English letters | Right words, English letters |
| Gemini 3.5 Flash-Lite | Right words, English letters | **Turned into near-Hindi** |

So the app now checks the first model’s language with a second model. Marathi can still be taken for Hindi when the free limit is reached. Choosing the language from the menu is surer.

# Search by meaning | Four embedding models compared on the same 30 unseen questions.

!fig embed | How often the right guide entry came first, out of 30 questions.

| 40 18 18 24
| Model | Right first | In the top three | Status |
| **Gemini embedding 001** | 29 (96.7%) | 30 (100%) | In use |
| EmbeddingGemma 300M | 28 (93.3%) | 29 (96.7%) | Not used: 309 MB |
| multilingual-e5-small | 23 (76.7%) | Not kept | Not used |
| multilingual MiniLM | 16 (53.3%) | Not kept | Not used |

# Which model is used, and when | Each job has something behind it, so one failure does not stop a delivery.

| 20 80
| Job | Order in which things are tried |
| Hearing | Our model on the phone, if turned on and sure → Sarvam Saaras v4 → Gemini 3.5 Flash-Lite with 3.5 Transcribe → the other Gemini models → typing |
| Speaking | Sarvam Bulbul v3 → the phone’s own voice → Gemini 3.8 TTS → a Hindi voice for languages close to Hindi → text |
| Understanding | Fixed rules → our classifier → Gemini 3.5 Flash-Lite → 3.1 Flash-Lite → 3 Flash Preview |
| Bills and packets | Gemini 3.5 Flash-Lite → 3.1 Flash-Lite → 3 Flash Preview → typing |
| Search | Gemini embedding → word search on the phone |
| Forecast | The best of our four methods on this shop’s earlier weeks. A new shop first gets a plain average |

**Sarvam has no credit now,** so on the live site Gemini does the online hearing. The hearing model on the phone is off until the owner turns it on under Awaaz.

## Used only while building

| 44 56
| Model | Used for |
| Kokoro-82M | Speaking the practice sentences |
| Piper `rohan` and `priyamvada` | Speaking the test sentences only |
| Gemini models and an AI coding assistant | Translating the app’s lines, and help with the code |

## Not a model, on purpose

Matching goods, adding the bill, dues, stock and dates are ordinary code. **698 automatic tests pass.** That shows the cases we thought of work. It is not an accuracy score.

# How far to trust this | What was measured fairly, and what is still unknown.

| 32 16 52
| Score | Trust | Why |
| Hearing, 92.4% and 86.3% | Partly | New voices, but computer voices. People are harder |
| Hearing new goods, 53% | Yes, as a weak point | It shows a real limit |
| Classifier, 17 of 38 | Partly | Unseen questions, but we wrote them |
| Lookups, 38 of 44 | Partly | We wrote the questions and the instructions |
| Search, 29 of 30 | Partly | Unseen questions, but we wrote them |
| Forecast, 14.4% | No, for a real shop | Made-up sales |
| Bills, packets, languages | No | Far too few examples |

**Not measured at all:** real voices, older people and children, regional accents, a noisy shop, a cheap phone’s microphone, handwritten bills, Sarvam’s models, how natural any voice sounds, and most of the 22 languages by voice.

**Next:** 3 shops and 10 real deliveries, with every mistake written down. Those will be the first scores that say something about real use.

> Where the numbers come from | `docs/ACCURACY.md`, `docs/MODELS.md` and `docs/MODEL-CARD-SPEECH.md` in the public repository. Hearing, lookups, search and reading were measured on 24 and 25 December 2026. The classifier and the forecast were measured again on 26 December.
