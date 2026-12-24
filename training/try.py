"""Scores a model on the tuning or test clips. usage: try.py root model set out.json"""
import sys, json, torch
from ears import load, tokens, wave, hear, wer, exact
root, path, sets, out = sys.argv[1:5]; dev = "mps" if torch.backends.mps.is_available() else "cpu"
tok = tokens(f"{root}/model"); model = load(path).to(dev); start = tok.convert_tokens_to_ids(["<|startoftranscript|>", "<|hi|>", "<|transcribe|>", "<|notimestamps|>"]); all_ = {}
for name in sets.split(","):
    rows = json.load(open(f"{root}/{name}.json")); got = hear(model, tok, [wave(r["path"]) for r in rows], dev, start)
    all_[name] = [{**r, "got": g} for r, g in zip(rows, got)]; print(name, len(rows), "words wrong %.3f" % wer([r["text"] for r in rows], got), "exact %.3f" % exact([r["text"] for r in rows], got))
    for r in all_[name][:6]: print("  ", r["text"], "=>", r["got"])
json.dump(all_, open(out, "w"), ensure_ascii=False)
