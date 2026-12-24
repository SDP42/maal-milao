"""The choosing set of goods that neither round was taught, spoken by the Mac's own Hindi voice. usage: fresh.py root"""
import json, os, subprocess, sys
import sentences as s
root = sys.argv[1]; items = [i for i in s.FRESH if i not in s.SEEN and i not in s.MORE and i not in s.NEW]; print("goods", len(items), "left out", set(s.FRESH) - set(items))
rows = [r for r in s.many(4242, 90, items) if r["kind"] in ("count", "sale")][:60]
for i, r in enumerate(rows):
    path = f"{root}/wav/fresh-{i}.wav"; subprocess.run(["say", "-v", "Lekha", "-o", path, "--file-format=WAVE", "--data-format=LEI16@16000", r["text"]], check=True); r.update(voice="mac", path=path)
json.dump(rows, open(f"{root}/fresh.json", "w"), ensure_ascii=False); print(len(rows), "lines")
