"""Makes the phone version: raw sound goes in, letters come out. usage: export.py root model outdir
Three savings: 10 seconds in place of 30, only Hindi word-pieces, and 8-bit numbers."""
import sys, json, os, numpy as np, torch, torch.nn.functional as F
from ears import load, tokens, pieces, FE, CTX
root, path, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); tok = tokens(f"{root}/model"); m = load(path).eval(); d = m.config.d_model; H = m.config.decoder_attention_heads; L = m.config.decoder_layers
keep, text = pieces(tok); S0 = len(text)

class Hear(torch.nn.Module):
    """Sound to pictures of sound to the encoder, plus what every decoder step will look at."""
    def __init__(s):
        super().__init__(); s.m = m.model; n = torch.arange(400).float(); k = torch.arange(201).float()[:, None]; win = torch.hann_window(400)
        s.register_buffer("dft", torch.cat([torch.cos(2 * np.pi * k * n / 400) * win, -torch.sin(2 * np.pi * k * n / 400) * win])[:, None]); s.register_buffer("bank", torch.tensor(FE.mel_filters.T, dtype=torch.float32))
    def forward(s, sound):
        z = F.conv1d(F.pad(sound[:, None], (200, 200), mode="reflect"), s.dft, stride=160)[:, :, :-1]
        x = torch.log10(torch.clamp(s.bank @ (z[:, :201] ** 2 + z[:, 201:] ** 2), min=1e-10)); x = torch.maximum(x, x.amax((1, 2), keepdim=True) - 8); x = (x + 4) / 4
        e = s.m.encoder; h = F.gelu(e.conv2(F.gelu(e.conv1(x)))).permute(0, 2, 1) + e.embed_positions.weight
        for l in e.layers:
            a = l.self_attn_layer_norm(h); h = h + look(l.self_attn, a, *kv(l.self_attn, a)); h = h + l.fc2(F.gelu(l.fc1(l.final_layer_norm(h))))
        h = e.layer_norm(h); return torch.stack([torch.stack(kv(l.encoder_attn, h)) for l in s.m.decoder.layers])
def cut(x): return x.reshape(1, -1, H, d // H).transpose(1, 2)
def kv(a, x): return cut(a.k_proj(x)), cut(a.v_proj(x))
def look(a, x, k, v): return a.out_proj((torch.softmax(cut(a.q_proj(x)) @ k.transpose(2, 3) * (d // H) ** -.5, -1) @ v).transpose(1, 2).reshape(1, -1, d))
class Write(torch.nn.Module):
    """One word-piece at a time. `past` grows by one each step."""
    def __init__(s): super().__init__(); s.m = m.model.decoder; s.register_buffer("e", m.model.decoder.embed_tokens.weight.data[keep].clone())
    def forward(s, piece, at, past, sound):
        h = (s.e[piece] + s.m.embed_positions.weight[at])[None]; new = []
        for i, l in enumerate(s.m.layers):
            a = l.self_attn_layer_norm(h); k, v = kv(l.self_attn, a); k, v = torch.cat([past[i, 0], k], 2), torch.cat([past[i, 1], v], 2); new.append(torch.stack([k, v]))
            h = h + look(l.self_attn, a, k, v); a = l.encoder_attn_layer_norm(h); h = h + look(l.encoder_attn, a, sound[i, 0], sound[i, 1]); h = h + l.fc2(F.gelu(l.fc1(l.final_layer_norm(h))))
        return torch.log_softmax(s.m.layer_norm(h)[0] @ s.e.T, -1), torch.stack(new)
with torch.no_grad():
    he, wr = Hear().eval(), Write().eval(); x = torch.randn(1, 160000) * .1; c = he(x); past = torch.zeros(L, 2, 1, H, 0, d // H)
    torch.onnx.export(he, (x,), f"{out}/hear.fp.onnx", input_names=["sound"], output_names=["heard"], opset_version=17, dynamo=False)
    torch.onnx.export(wr, (torch.tensor([S0]), torch.tensor([0]), torch.zeros(L, 2, 1, H, 1, d // H), c), f"{out}/write.fp.onnx", input_names=["piece", "at", "past", "heard"], output_names=["next", "grown"], dynamic_axes={"past": {4: "n"}, "grown": {4: "m"}}, opset_version=17, dynamo=False)
from onnxruntime.quantization import quantize_dynamic, QuantType
for n in ["hear", "write"]: quantize_dynamic(f"{out}/{n}.fp.onnx", f"{out}/{n}.onnx", op_types_to_quantize=["MatMul"], per_channel=True, weight_type=QuantType.QInt8)
json.dump({"pieces": text, "start": list(range(S0, S0 + 4)), "end": S0 + 4, "layers": L, "heads": H, "size": d // H}, open(f"{out}/pieces.json", "w"), separators=(",", ":"))
print("pieces kept", len(keep), "of", len(tok), {f: round(os.path.getsize(f"{out}/{f}") / 1e6, 1) for f in sorted(os.listdir(out))})
