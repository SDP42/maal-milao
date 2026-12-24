# Model card: Maal Milao shop hearing

A small Hindi speech model that hears shop counts and commands inside the browser, with no internet.

## Details

| | |
|---|---|
| Made by | Team Outliers, 24 December 2026 |
| Starts from | [`ARTPARK-IISc/whisper-tiny-vaani-hindi`](https://huggingface.co/ARTPARK-IISc/whisper-tiny-vaani-hindi), built on OpenAI Whisper tiny |
| Size | 37.8 million numbers. 23 MB for the phone, plus 4 MB to run it |
| Input and output | Up to 10 seconds of sound. Hindi text, and how sure it is |
| Licence | Apache 2.0, like the model it starts from |
| Files | `public/ears`, made by the code in `training` |

## Use it for

Counting goods, short sales, cash and credit lines, and app commands, in Hindi or Hinglish.

**Do not use it for** general dictation, other languages, or anything where a wrong number is not checked by a person.

## How to turn it on

Open **Awaaz**, then **Phone par hi suno**. It downloads once.

- When it is sure, the app acts on what it heard and the sound never leaves the phone.
- When it is not sure, the sound goes to the online AI. Without internet, the owner is asked again.

## Training

1. We wrote shop sentences with their right answers: goods, numbers, sales, cash, credit and commands.
2. Kokoro-82M spoke them, with blended speakers.
3. Every clip was changed each time: noise, people talking, echo, poor microphone, faster and slower.
4. **Round 1:** 2,000 clips, 22 minutes on an M1 laptop.
5. **Round 2:** 5,282 clips with many more goods, everyday talk and 56 real readings, 30 minutes.
6. The final model is a mix: 40% of the starting model, 25% of round 1 and 35% of round 2. All grew from the same model, so they can be averaged.
7. We kept only the 934 word pieces that Hindi needs, out of 51,865, and stored the numbers in 8 bits.

**Choosing:** 16 mixes were compared on one computer voice kept for tuning, the Mac's Hindi voice with and without noise, 11 goods taught in neither round, and 16 real readings.

## Results

| Test on two voices it never met | Item and number right |
|---|---|
| Known goods, quiet | 92.4% |
| Known goods, people talking behind | 86.3% |
| New goods | 53% |

It takes about 0.4 seconds for a line in a laptop browser. A cheap phone will be slower, and we have not measured one. More is in [ACCURACY.md](ACCURACY.md).

## Limits and risks

- **It has not been tested on people speaking shop Hindi.** Every shop line in our tests was spoken by a computer.
- It hears general Hindi **worse** than the model it started from: 71% of words wrong on 27 clips of real people reading. It was sure enough to act on none of them.
- Names of new goods are wrong about half the time. It was sure on 24 of 80 such lines, and right on 23.
- It mixes up some numbers that sound alike, such as 23 and 30, or 43 and 45, even when it is sure.
- The two test voices scored 95.5% and 88.8%, so results change with the speaker. We do not know how it does with older people, children or regional accents.

**Guards:** the app reads each number back, lets the owner correct it, and saves a delivery only after "haan".

## Energy

About 52 minutes of training on one laptop, besides making the speech. We did not measure the power used.

## Sources

The practice and test voices, with their licences, are in [THIRD-PARTY.md](THIRD-PARTY.md). The sentences and clips are described in [DATA-CARD.md](DATA-CARD.md).
