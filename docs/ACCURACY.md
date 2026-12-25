# Accuracy

What we scored, on what, and how far to trust it. Figures are from 24 and 25 December 2026. **No test used a real shop or a real person speaking shop Hindi.**

## In one table

| Part | Score | Tested on | Trust it? |
|---|---|---|---|
| Sums, matching rules, dues, stock | Not a model | 662 automatic tests, all pass | Yes, for the cases we thought of |
| Our own hearing on the phone, known goods | 92.4% of item and number pairs right | 200 lines, two computer voices never used before | Partly. People are harder than computer voices |
| The same, with people talking behind | 86.3% | The same lines with real talk mixed in | Partly |
| The same, goods it was never taught | 53% | 80 lines, 10 new names | It is a real weak point |
| Choosing the right lookup (Gemini) | 38 of 44 | Questions we wrote | Partly. We wrote the instructions too |
| Question classifier on the phone | 17 of 38 answered by itself, none wrong. The rest are passed on | Unseen questions we wrote | Partly |
| Guide search | Right entry first 29 of 30 times | Unseen questions we wrote | Partly |
| Bill reading | 3 of 3 lines and the total | One clean printed sample, and the same picture tilted, blurred, creased and darkened on the computer | No. One bill proves little |
| Packet reading | Name, weight, MRP and dates right, once | One packet we drew ourselves | No |
| A packet's last day, from the print | Not a model | Tests for each common way of printing a date | Yes, for the ways we thought of |
| Language of the speaker | 8 of 9, twice. Odia fails | One line each, computer voices, also used while improving it | No. Too few |
| Forecast | See below | Made-up sales | No, not for a real shop |

Three of the six missed lookups came from the free AI limit, not a wrong choice. The other three were right when asked again.

## Our hearing model, in detail

The full story is in [the model card](MODEL-CARD-SPEECH.md). A line is "right" only when the app would write the right item with the right number.

| Final test | Item and number | Whole line | Acts by itself | Right when it does |
|---|---|---|---|---|
| Quiet, 200 lines | 230 of 249 (92.4%) | 179 (89.5%) | 160 | 153 |
| Voice `rohan`, 100 lines | 127 of 133 (95.5%) | 94 | 85 | 84 |
| Voice `priyamvada`, 100 lines | 103 of 116 (88.8%) | 85 | 75 | 69 |
| People talking behind, 200 lines | 215 of 249 (86.3%) | 165 (82.5%) | 141 | 136 |
| New goods, 80 lines | 53 of 100 | 38 (47.5%) | 24 | 23 |

**"Acts by itself"** means the model was sure enough. Otherwise the app asks the online AI, or asks the owner.

We trained twice, and the trade was not free:

| Same test lines | Starting model | Round 1 | Final mix |
|---|---|---|---|
| Words wrong, known goods | 51.5% | 2.0% | 3.8% |
| Item and number, known goods | | 96.0% | 92.4% |
| Item and number, new goods | | 16% | 53% |
| Words wrong, real people reading general Hindi | 44.7% (102 clips) | 95.1% (102 clips) | 71.2% (27 of those clips) |

Round 1 had learnt our list too well: it turned unknown words into goods it knew. We gave up 3.6 points on known goods to make it better at new ones, because a real shop sells things we never listed.

**A mistake to know about:** तेईस (23) is sometimes heard as तीस (30), and the model is sure of it. This is why every number is read back.

## Forecast

Four methods compete on past weeks, and the best is used. A day being tested is never used in training. The error below is in weekly sales, on 20 made-up shops not used while building it.

| Method | Error |
|---|---|
| Last week repeated | 16.5% |
| **Our automatic choice** | **14.4%** |
| Weekday average, always | 14.2% |

A plain weekday average did as well as our automatic choice. Our own code made these sales, so they say nothing about a real shop.

## Rules we kept

- The test voices were never used to train or to choose a version.
- We looked at the final test once for each round. The second round's version was chosen before its test was opened.
- Both rounds were tested on the same two voices, and round 1's result told us to go after new goods. A third voice would be a fairer check.
- After the test we fixed one matching fault it showed ("पारलेजी" as one word). The scores above are from before that fix.

## Not measured

Real voices, old or very young speakers, regional accents, a real noisy shop, a cheap phone's microphone, handwritten or creased bills, and most of the 22 languages by voice.
