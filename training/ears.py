"""Shared: loading the small Hindi speech model, cut down to 10-second clips, and scoring what it hears."""
import json, re, numpy as np, soundfile as sf, torch
from transformers.models.gpt2.tokenization_gpt2 import bytes_to_unicode
from transformers import WhisperForConditionalGeneration, WhisperFeatureExtractor, WhisperTokenizer

CTX = 500  # 10 seconds. A counted line is short, and a third of the work is a third of the wait on a cheap phone.

def load(path):
    model = WhisperForConditionalGeneration.from_pretrained(path, torch_dtype=torch.float32, attn_implementation="sdpa")
    enc = model.model.encoder
    if enc.embed_positions.weight.shape[0] != CTX:
        cut = torch.nn.Embedding(CTX, enc.embed_positions.weight.shape[1]); cut.weight.data = enc.embed_positions.weight.data[:CTX].clone(); cut.requires_grad_(False)
        enc.embed_positions = cut; enc.max_source_positions = CTX; enc.config.max_source_positions = CTX; model.config.max_source_positions = CTX
    model.generation_config.forced_decoder_ids = None; model.config.forced_decoder_ids = None; model.generation_config.suppress_tokens = None; model.generation_config.begin_suppress_tokens = None
    return model

FE = WhisperFeatureExtractor(feature_size=80, chunk_length=10)
def tokens(path): return WhisperTokenizer.from_pretrained(path, language="hi", task="transcribe")
START = ["<|startoftranscript|>", "<|hi|>", "<|transcribe|>", "<|notimestamps|>"]
def pieces(tok):
    """The 934 word-pieces that can be part of Hindi, out of 51,865: the only ones trained, tried or shipped.
    A piece stays only if every byte in it can be part of Hindi letters, a space or simple punctuation."""
    back = {c: b for b, c in bytes_to_unicode().items()}; ok = set(b" ,.?|-0123456789") | {0xE0, 0xA4, 0xA5} | set(range(0x80, 0xC0))
    kept = [(i, [back[c] for c in w]) for w, i in sorted(tok.get_vocab().items(), key=lambda q: q[1]) if i < 50257 and all(c in back and back[c] in ok for c in w)]
    return [i for i, _ in kept] + tok.convert_tokens_to_ids(START) + [tok.eos_token_id], [b for _, b in kept]
def wave(path): return sf.read(path, dtype="float32")[0][:160000]
def mel(waves): return torch.tensor(FE(waves, sampling_rate=16000, return_tensors="np").input_features)

@torch.no_grad()
def hear(model, tok, waves, dev, start):
    """Greedy, the same way the phone does it."""
    model.eval(); out = []; keep = torch.tensor(pieces(tok)[0], device=dev)
    for i in range(0, len(waves), 16):
        x = mel(waves[i:i + 16]).to(dev, model.dtype); enc = model.model.encoder(x).last_hidden_state
        ids = torch.tensor([start] * x.shape[0], device=dev); past = None; step = ids; done = torch.zeros(x.shape[0], dtype=torch.bool, device=dev); said = []
        for _ in range(60):
            o = model(encoder_outputs=(enc,), decoder_input_ids=step, past_key_values=past, use_cache=True)
            past = o.past_key_values; nxt = keep[o.logits[:, -1][:, keep].argmax(-1)]; nxt = torch.where(done, tok.eos_token_id, nxt); done |= nxt == tok.eos_token_id; said.append(nxt); step = nxt[:, None]
            if done.all(): break
        out += [t.strip() for t in tok.batch_decode(torch.stack(said, 1), skip_special_tokens=True)]
    return out

plain = lambda t: re.sub(r"[^\w\u0900-\u097F ]+", " ", t.replace("़", "").replace("ँ", "ं")).split()
def wer(want, got):
    bad = all_ = 0
    for w, g in zip(want, got):
        a, b = plain(w), plain(g); d = list(range(len(b) + 1))
        for i, x in enumerate(a, 1):
            p, d[0] = d[0], i
            for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
        bad += d[-1]; all_ += len(a)
    return bad / max(1, all_)
exact = lambda want, got: sum(plain(a) == plain(b) for a, b in zip(want, got)) / len(want)
