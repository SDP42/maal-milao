# Data card

Every set of data in the project. **None of it comes from a real shop, customer or supplier.**

| Data | Size | Where from | Used for |
|---|---|---|---|
| Sample shop, bill, suppliers, prices | 1 shop, 7 items | Written by us | Demo and tests |
| Sample grain bill and sample packet | 1 of each | Drawn by us. The names on them are only for the demo | Demo and tests |
| Sample sales | 140 days | Made by our code, with weekday, salary-week and winter patterns we chose | Forecast demo |
| Questions for the phone's classifier | | Written by us | Training the classifier |
| Labelled questions for lookups | 44 | Written by us | Scoring the assistant |
| Guide for shop questions | 38 entries | Written by us from public pages | Search by meaning |
| Festivals, state days and matches | 183 events | Public pages, each linked in the code | Forecast and orders |
| App lines in 23 languages | One file each in `public/lang` | Machine translation, checked by rules | Screens and speech |
| Practice speech for hearing | 5,282 clips | Computer-made, except 56 real readings | Training, see [the model card](MODEL-CARD-SPEECH.md) |

## Practice speech

| Part | Clips | What is said |
|---|---|---|
| Shop lines, first round | 2,000 | Counts, sales, credit and commands, on the shop's own goods |
| Shop lines, second round | 2,400 | The same, on many more kinds of goods and names |
| Ordinary talk | 826 | Everyday Hindi, so the model does not forget it |
| Real people | 56 | General sentences from the open FLEURS set, development part |

The computer-made clips were spoken by Kokoro-82M with blended speakers. Each clip changes every time it is used: noise, other people talking, echo, a poor microphone, faster or slower.

## Known skews

- The sentences were written by our team, so they follow how we think shopkeepers speak.
- Blended computer voices are clearer and more alike than people.
- The made-up sales follow our own patterns, so forecast scores on them say little about a real shop.

## What we do not collect

No voice, photo or book of any user was used for training. The app has no analytics.
