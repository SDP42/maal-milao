"""How much of the training to keep. Part trained, part original often does better on voices neither has met.
Chosen on the tuning voice, the Mac's own voices and a few real people. The test voices and the other real people are never opened here.
usage: pick.py root model blend-it-was-saved-with out.json [blend to save]"""
import sys, json, torch
from ears import START, load, tokens, wave, hear, wer, exact
root, path, had, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]; dev = "mps" if torch.backends.mps.is_available() else "cpu"
tok = tokens(f"{root}/model"); start = tok.convert_tokens_to_ids(START); first = load(f"{root}/model").state_dict(); model = load(path); now = {k: v.clone() for k, v in model.state_dict().items()}
mixed = lambda a: {k: first[k] + (a / had) * (now[k] - first[k]) if now[k].is_floating_point() else now[k] for k in now}
if len(sys.argv) > 5: model.load_state_dict(mixed(float(sys.argv[5]))); model.save_pretrained(path + "-picked"); sys.exit(print("saved", path + "-picked"))
sets = {n: json.load(open(f"{root}/{n}.json")) for n in ("tune", "mac", "mac-noisy", "real-pick")}; waves = {n: [wave(r["path"]) for r in rows] for n, rows in sets.items()}; all_ = {}; model.to(dev)
for a in (1, .85, .7, .55, .4):
    model.load_state_dict(mixed(a)); say = f"keep {a}:"
    for n, rows in sets.items():
        want = [r["text"] for r in rows]; got = hear(model, tok, waves[n], dev, start); say += f"  {n} words wrong {wer(want, got):.3f} exact {exact(want, got):.3f}"
        all_[f"{n} {a}"] = [{**r, "got": g, "sure": 1, "low": 1} for r, g in zip(rows, got)]
    print(say, flush=True)
json.dump(all_, open(out, "w"), ensure_ascii=False)
