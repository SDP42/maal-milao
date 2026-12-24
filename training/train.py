"""Fine-tunes the small Hindi model on kirana speech. usage: train.py root name '{"lr":..., "minutes":...}'
Every clip is changed each time it is used: noise, other people talking, echo, a poor microphone, quiet or loud."""
import copy, os, sys, json, time, random, math, numpy as np, torch
from scipy.signal import fftconvolve, butter, sosfilt
from ears import START, load, tokens, pieces, wave, mel, hear, wer, exact
root, name = sys.argv[1:3]; T = time.time()
P = {"lr": 2e-4, "minutes": 2, "batch": 8, "freeze": False, "noise": .7, "join": .35, "mask": True, "seed": 1, "mix": {"train": 1}, **json.loads(sys.argv[3])}
dev = "mps"; torch.mps.set_per_process_memory_fraction(.75); torch.set_num_threads(3); random.seed(P["seed"]); np.random.seed(P["seed"]); torch.manual_seed(P["seed"])
tok = tokens(f"{root}/model"); start = tok.convert_tokens_to_ids(START)
keep = torch.tensor(pieces(tok)[0]); place = torch.full((len(tok),), -100); place[keep] = torch.arange(len(keep)); keep = keep.to(dev)
from sentences import many, many_wide, SEEN
# Whatever speak.py has finished so far. The same seeds give the same sentences.
made = lambda name, k, lines: [{**r, "path": p} for i, r in enumerate(lines) if os.path.exists(p := f"{root}/wav/{name}-{k}-mix-{i}.flac") and os.path.getmtime(p) < time.time() - 5]
read = lambda name: json.load(open(f"{root}/{name}.json")) if os.path.exists(f"{root}/{name}.json") else []
groups = {"train": lambda: [r for k in range(12) for r in made("train", k, many((11 + k) * 100, 400, SEEN))], "wide": lambda: [r for k in range(8) for r in made("wide", k, many_wide((101 + k) * 100, 400))],
    "talk": lambda: [r for k in range(2) for r in made("talk", k, [{"text": t} for t in read("talk")])], "real": lambda: read("real-train")}  # the last are real people, reading general sentences
rows, of, share = [], [], []
for name_, w in P["mix"].items(): got = groups[name_](); of.append(list(range(len(rows), len(rows) + len(got)))); rows += got; share.append(w); print(name_, len(got), "clips")
sound = [wave(r["path"]) for r in rows]; tune = read("tune"); tunewav = [wave(r["path"]) for r in tune]; heard = read("real-pick"); heardwav = [wave(r["path"]) for r in heard]
model = load(P.get("from", f"{root}/model")).to(dev); first = {k: v.detach().clone() for k, v in model.state_dict().items()}
if P["freeze"]: model.model.encoder.requires_grad_(False)

def person(x):
    """Plays the clip a little faster or slower, which also moves the pitch: a cheap way to meet more people."""
    if random.random() < .3: return x
    f = random.uniform(.84, 1.2); return np.interp(np.arange(0, len(x) - 1, f), np.arange(len(x)), x).astype(np.float32)

def rough(x):
    g = random.random
    x = x * 10 ** (random.uniform(-14, 6) / 20)
    if g() < .35:
        n = int(random.uniform(.08, .4) * 16000); echo = np.random.randn(n) * np.exp(-6 * np.arange(n) / n); echo[0] = random.uniform(3, 12); y = fftconvolve(x, echo)[:len(x)]; x = y / (abs(y).max() + 1e-6) * abs(x).max()
    if g() < P["noise"]:
        n = len(x); k = random.choice(["hiss", "low", "talk", "talk", "hum"])
        if k == "talk":
            z = np.zeros(n)
            for _ in range(random.randint(1, 4)): o = random.choice(sound); s = random.randint(0, max(0, n - 1)); m = min(len(o), n - s); z[s:s + m] += o[:m]
        elif k == "hum": t = np.arange(n) / 16000; f = random.uniform(45, 180); z = sum(np.sin(2 * np.pi * f * h * t) / h for h in range(1, 6)) + .2 * np.random.randn(n)
        else:
            z = np.random.randn(n)
            if k == "low": F = np.fft.rfft(z); F /= np.sqrt(np.arange(len(F)) + 1); z = np.fft.irfft(F, n)
        lo = 6 if k == "talk" else 3
        x = x + z * (np.sqrt((x ** 2).mean()) / (np.sqrt((z ** 2).mean()) + 1e-6)) * 10 ** (-random.uniform(lo, 25) / 20)
    if g() < .25: x = sosfilt(butter(4, [random.uniform(100, 300), random.uniform(3000, 6500)], "band", fs=16000, output="sos"), x)
    return np.clip(x, -1, 1).astype(np.float32)

def one():
    pick = random.choices(range(len(of)), share)[0]; i = random.choice(of[pick]); x, t = person(sound[i]), rows[i]["text"]
    if random.random() < P["join"]:
        j = random.choice(of[pick]); gap = np.zeros(int(random.uniform(.15, .7) * 16000), np.float32)
        if len(x) + len(gap) + len(sound[j]) < 152000: x, t = np.concatenate([x, gap, sound[j]]), t + ", " + rows[j]["text"]
    lead = np.zeros(int(random.uniform(0, .5) * 16000), np.float32); return rough(np.concatenate([lead, x])[:160000]), t

def batch():
    b = [one() for _ in range(P["batch"])]; x = mel([a for a, _ in b])
    if P["mask"]:
        for k in range(len(b)):
            for _ in range(2): w = random.randint(0, 12); a = random.randint(0, 80 - w); x[k, a:a + w] = 0
            w = random.randint(0, 30); a = random.randint(0, 400); x[k, :, a:a + w] = 0
    ids = [start + tok(t, add_special_tokens=False).input_ids + [tok.eos_token_id] for _, t in b]; n = 100
    ids = [q[:n] for q in ids]; inp = torch.tensor([q + [tok.eos_token_id] * (n - len(q)) for q in ids]); lab = torch.tensor([[-100] * len(start) + q[len(start):] + [-100] * (n - len(q)) for q in ids]); return x, inp[:, :-1], torch.where(lab < 0, -100, place[lab.clamp(min=0)])[:, 1:]

def score():
    torch.mps.empty_cache(); m = copy.deepcopy(model).to("cpu"); got = hear(m, tok, tunewav, "cpu", start); want = [r["text"] for r in tune]; model.train()
    return wer(want, got), exact(want, got), wer([r["text"] for r in heard], hear(m, tok, heardwav, "cpu", start)) if heard else 0
params = [p for p in model.parameters() if p.requires_grad]; opt = torch.optim.AdamW(params, P["lr"], weight_decay=.01, betas=(.9, .98))
from concurrent.futures import ThreadPoolExecutor
pool = ThreadPoolExecutor(2); nxt = [pool.submit(batch) for _ in range(3)]
odd = {t for r in rows + tune for i in tok(r["text"], add_special_tokens=False).input_ids if place[i] < 0 for t in [tok.decode([i])]}; print("pieces", len(keep), "not covered", odd)
print("clips", len(rows), "untrained: words wrong %.3f exact %.3f, real people %.3f" % score(), flush=True); print("setup and first score %.0f s" % (time.time() - T), flush=True); t0 = time.time(); total = P["minutes"] * 60; step = 0; run = 0; last = time.time()
while (done := (time.time() - t0) / total) < 1:
    for g in opt.param_groups: g["lr"] = P["lr"] * min(1, done / .06 + .02) * (.5 + .5 * math.cos(math.pi * done))
    x, inp, lab = nxt.pop(0).result(); nxt.append(pool.submit(batch))
    out = model.model(input_features=x.to(dev), decoder_input_ids=inp.to(dev)).last_hidden_state @ model.model.decoder.embed_tokens.weight[keep].T; loss = torch.nn.functional.cross_entropy(out.flatten(0, 1), lab.to(dev).flatten(), ignore_index=-100, label_smoothing=.05)
    loss.backward(); torch.nn.utils.clip_grad_norm_(params, 1.); opt.step(); opt.zero_grad(set_to_none=True); step += 1
    if step % 20 == 1: run = loss.item(); torch.mps.empty_cache()
    if time.time() - last > max(60, total / 8) and step > 1: print(f"{done:.0%} step {step} loss {run:.2f}", "words wrong %.3f exact %.3f, real people %.3f" % score(), "at %.0f s" % (time.time() - t0), flush=True); last = time.time(); model.save_pretrained(f"{root}/out/{name}")
model.save_pretrained(f"{root}/out/{name}"); print(json.dumps({"name": name, **P, "steps": step})); print("Now choose how much of it to keep: pick.py")
