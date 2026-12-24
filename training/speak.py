"""Turns the sentences into speech. Training uses only Kokoro (Apache 2.0). Tuning and test each get voices the others never use.
usage: speak.py root set[,set...]"""
import json, os, sys, random, time, numpy as np, soundfile as sf, torch
from math import gcd
from scipy.signal import resample_poly
from sentences import SEEN, NEW, many, many_wide
root = sys.argv[1]
SETS = {  # voices, sentences for each, seed, items
    **{f"train-{i}": (["k:mix"], 400, 11 + i, SEEN) for i in range(12)},
    "tune": (["k:hm_psi"], 120, 21, SEEN), "test": (["p:rohan", "p:priyamvada"], 100, 31, SEEN), "new": (["p:rohan", "p:priyamvada"], 40, 41, NEW),
    **{f"wide-{i}": (["k:mix"], 400, 101 + i, "wide") for i in range(8)}, **{f"talk-{i}": (["k:mix"], None, 201 + i, "talk") for i in range(2)}}  # second round
HINDI, OTHERS = ["hf_alpha", "hf_beta", "hm_omega"], ["af_heart", "af_bella", "af_nicole", "af_sky", "am_adam", "am_michael", "am_fenrir", "bf_emma", "bm_george", "bm_lewis", "ef_dora", "em_alex", "if_sara", "im_nicola", "pf_dora", "pm_alex"]

def k16(x, rate):
    g = gcd(rate, 16000); return resample_poly(x, 16000 // g, rate // g).astype(np.float32)

class Kokoro:
    def __init__(self):
        from unittest.mock import MagicMock; sys.modules.setdefault("misaki", MagicMock())  # only its English side needs this
        from loguru import logger; logger.remove(); from kokoro.model import KModel; from kokoro_onnx.tokenizer import Tokenizer
        self.dev = os.environ.get("ON", "cpu"); torch.set_num_threads(4); self.tok = Tokenizer()
        self.m = KModel(repo_id="hexgrad/Kokoro-82M", config=f"{root}/tts/config.json", model=f"{root}/tts/kokoro.pth", disable_complex=True).to(self.dev).eval()
        self.v = {n: torch.tensor(np.fromfile(f"{root}/tts/v/{n}.bin", np.float32).reshape(-1, 1, 256)) for n in HINDI + OTHERS + ["hm_psi"]}
    def person(self, r):
        """A new speaker each time: Hindi voices blended with a little of someone else's. The tuning voice is never in the blend."""
        a, b = r.sample(HINDI, 2); w = r.random(); m = r.choice([0, .2, .35, .5])
        return (self.v[a] * w + self.v[b] * (1 - w)) * (1 - m) + self.v[r.choice(OTHERS)] * m
    def say(self, text, voice, speed):
        ph = self.tok.phonemize(text, "hi"); return self.m(ph, voice[min(len(ph), 509)], speed).numpy(), 24000

kok = None
for which in sys.argv[2].split(","):
    voices, count, seed, items = SETS[which]; r = random.Random(seed); os.makedirs(f"{root}/wav", exist_ok=True); rows = []; t = time.time()
    for v in voices:
        eng, name = v.split(":")
        if eng == "k": kok = kok or Kokoro()
        else:
            from piper_tts import PiperVoice, SynthesisConfig
            pip = PiperVoice.load(f"{root}/tts/{name}.onnx")
        # General sentences keep the model able to hear ordinary Hindi, not only shop words.
        lines = many_wide(seed * 100, count) if items == "wide" else [{"kind": "read", "text": t, "want": []} for t in json.load(open(f"{root}/talk.json"))] if items == "talk" else many(seed * 100 + voices.index(v), count, items)
        for i, s in enumerate(lines):
            speed = r.uniform(.8, 1.3); noise = r.uniform(.5, .8); who = kok.person(r) if name == "mix" else None; path = f"{root}/wav/{which}-{name}-{i}.flac"
            if not os.path.exists(path):
                if eng == "k": x, rate = kok.say(s["text"], who if who is not None else kok.v[name], speed)
                else:
                    c = list(pip.synthesize(s["text"], SynthesisConfig(length_scale=1 / speed, noise_scale=noise))); x, rate = np.concatenate([a.audio_float_array for a in c]), c[0].sample_rate
                x = k16(np.asarray(x, np.float32), rate); sf.write(path, x / max(1e-4, abs(x).max()) * .7, 16000)
            rows.append({**s, "voice": name, "path": path})
            if "--quick" in sys.argv and i > 12: break
    if "--quick" not in sys.argv: json.dump(rows, open(f"{root}/{which}.json", "w"), ensure_ascii=False)
    print(which, len(rows), "in %.0f s" % (time.time() - t), flush=True)
