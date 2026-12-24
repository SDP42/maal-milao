"""Mixes the starting model with both training rounds. All three grew from the same numbers, so their average is a working model too.
Chosen on the choosing sets only. usage: soup.py root round1 round1-share round2 out.json ["a,b" to save as folder]"""
import json, sys, torch
from ears import START, load, tokens, wave, hear, wer, exact
root, one, had, two, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4], sys.argv[5]; dev = "mps" if torch.backends.mps.is_available() else "cpu"
tok = tokens(f"{root}/model"); start = tok.convert_tokens_to_ids(START); model = load(f"{root}/model"); copy = lambda m: {k: v.clone() for k, v in m.state_dict().items()}
base = copy(model); A = copy(load(one)); B = copy(load(two))
mixed = lambda a, b: {k: base[k] + a / had * (A[k] - base[k]) + b * (B[k] - base[k]) if base[k].is_floating_point() else base[k] for k in base}
if len(sys.argv) > 6: a, b = map(float, sys.argv[6].split(",")); model.load_state_dict(mixed(a, b)); model.save_pretrained(sys.argv[7]); sys.exit(print("saved", sys.argv[7]))
sets = {n: json.load(open(f"{root}/{n}.json")) for n in ("tune", "mac", "mac-noisy", "fresh", "real-pick")}; waves = {n: [wave(r["path"]) for r in rows] for n, rows in sets.items()}; model.to(dev); all_ = {}
for a, b in [(.55, 0), (0, .7), (0, 1), (.3, .3), (.3, .5), (.4, .4), (.5, .3), (.5, .5), (.3, .7)]:
    model.load_state_dict(mixed(a, b)); say = f"{a}+{b}:"
    for n, rows in sets.items():
        want = [r["text"] for r in rows]; got = hear(model, tok, waves[n], dev, start); say += f" {n} {wer(want, got):.3f}"; all_[f"{n} {a}+{b}"] = [{**r, "got": g, "sure": 1, "low": 1} for r, g in zip(rows, got)]
    print("words wrong", say, flush=True)
json.dump(all_, open(out, "w"), ensure_ascii=False)
