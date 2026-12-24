# Our own Hindi ears

The app's hearing used to need the internet and a free AI limit. This folder trains a small open speech model on kirana counting, so the phone can hear by itself.

| Step | File |
|---|---|
| Write kirana sentences and their right answers | `sentences.py` |
| Speak them with open voices | `speak.py` |
| Train, with noise, echo, other talkers and changed voices | `train.py` |
| Shrink for the phone | `export.py` |
| Pick how much of the training to keep, then mix both rounds | `pick.py`, `soup.py` |
| Goods taught in neither round, for choosing | `fresh.py` |
| Put people talking behind the test lines | `noisy.py` |
| Hear the test clips as the phone does | `phone.py` |
| Score with the app's own item and number rules | `score.test.ts` |

## Where it comes from

- Starting model: [ARTPARK-IISc/whisper-tiny-vaani-hindi](https://huggingface.co/ARTPARK-IISc/whisper-tiny-vaani-hindi) (Apache 2.0), itself made from OpenAI's Whisper tiny.
- Training and tuning speech: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Speakers are blended, and the tuning voice is never in the training blend.
- Test speech: two Piper voices, `rohan` and `priyamvada`, heard only in the final test. They are never used to train or tune.
- Check on real people: short clips from the Hindi development part of [FLEURS](https://huggingface.co/datasets/google/fleurs) (CC BY 4.0). They read general sentences, not shop talk. The starting model's makers list FLEURS among its training data, so this only shows whether our training spoiled anything.
- Running it: ONNX Runtime Web (MIT).

No customer's or shopkeeper's voice was used.

## Making it smaller

- It listens to 10 seconds at a time, not 30.
- It keeps only the 934 word-pieces that can write Hindi, out of 51,865.
- Its numbers are stored in 8 bits.

## Result

| Two voices it never met | Item and number right |
|---|---|
| Known goods | 230 of 249 (92.4%) |
| With people talking behind | 215 of 249 (86.3%) |
| Goods it was never taught | 53 of 100 |

It has not been tested on real shopkeepers. The [model card](../docs/MODEL-CARD-SPEECH.md) has the full story, with what got worse.

## Do it again

Each script says how to call it in its first lines. The order is `speak.py`, `train.py` twice, `fresh.py`, `soup.py`, `export.py`, `phone.py`, then the score. It ran on an 8 GB M1 laptop.
