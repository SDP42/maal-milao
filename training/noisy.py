"""Puts real people talking (FLEURS clips) behind the test lines, 10 dB quieter, like a shop with customers in it.
usage: noisy.py root set[,set...] [dB]"""
import json, random, sys, numpy as np, soundfile as sf
from ears import wave
root, sets, db = sys.argv[1], sys.argv[2].split(","), float((sys.argv + ["10"])[3]) if len(sys.argv) > 3 else 10.0
crowd = [wave(r["path"]) for r in json.load(open(f"{root}/real.json"))]; r = random.Random(77)
for name in sets:
    rows = json.load(open(f"{root}/{name}.json")); out = []
    for i, row in enumerate(rows):
        x = wave(row["path"]); x = np.concatenate([np.zeros(3200, np.float32), x, np.zeros(3200, np.float32)])[:160000]; z = np.zeros(len(x), np.float32)
        for _ in range(3):
            o = r.choice(crowd); at = r.randrange(max(1, len(o) - 8000)); o = np.tile(o[at:], 1 + len(x) // max(1, len(o) - at))[:len(x)]; z += o / (np.sqrt((o ** 2).mean()) + 1e-6)
        z *= np.sqrt((x ** 2).mean()) / (np.sqrt((z ** 2).mean()) + 1e-6) * 10 ** (-db / 20); path = f"{root}/wav/{name}-noisy-{i}.flac"; y = x + z
        sf.write(path, y / max(1, abs(y).max()), 16000); out.append({**row, "path": path})
    json.dump(out, open(f"{root}/{name}-noisy.json", "w"), ensure_ascii=False); print(name, len(out), "clips with talking behind,", db, "dB quieter")
