"""Runs the phone version exactly as the app does, with a sureness for each line. usage: phone.py root dir sets out.json [fp]"""
import sys, json, time, numpy as np, onnxruntime as ort
from ears import wave, wer, exact
def phone(d, fp=False):
    o = ort.SessionOptions(); o.intra_op_num_threads = 2; q = ".fp" if fp else ""; he, wr = (ort.InferenceSession(f"{d}/{n}{q}.onnx", o, providers=["CPUExecutionProvider"]) for n in ("hear", "write")); T = json.load(open(f"{d}/pieces.json"))
    def run(x):
        s = np.zeros((1, 160000), np.float32); s[0, :len(x)] = x[:160000]; heard = he.run(None, {"sound": s})[0]; past = np.zeros((T["layers"], 2, 1, T["heads"], 0, T["size"]), np.float32); said, sure = [], []; feed = list(T["start"])
        for at in range(90):
            p = feed[at] if at < 4 else said[-1]; nxt, past = wr.run(None, {"piece": np.array([p]), "at": np.array([at]), "past": past, "heard": heard})
            if at < 3: continue
            lp = nxt[0].copy(); lp[T["start"]] = -99; b = int(lp.argmax()); sure.append(float(lp[b]))
            if b == T["end"]: break
            said.append(b)
        return bytes(b for i in said for b in T["pieces"][i]).decode("utf8", "ignore").strip(), float(np.exp(np.mean(sure))), float(np.exp(min(sure)))
    return run
if __name__ == "__main__":
    root, d, sets, out = sys.argv[1:5]; run = phone(d, "fp" in sys.argv); all_ = {}
    for n in sets.split(","):
        rows = json.load(open(f"{root}/{n}.json")); t = time.time(); got = [run(wave(r["path"])) for r in rows]; all_[n] = [{**r, "got": g, "sure": s, "low": l} for r, (g, s, l) in zip(rows, got)]
        want = [r["text"] for r in rows]; g = [a for a, _, _ in got]; print(n, len(rows), "words wrong %.3f exact %.3f, %.2f s each" % (wer(want, g), exact(want, g), (time.time() - t) / len(rows)), flush=True)
    json.dump(all_, open(out, "w"), ensure_ascii=False)
