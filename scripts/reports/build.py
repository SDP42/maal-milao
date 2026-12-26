"""Builds the two PDF reports from plain text. usage: python3 scripts/reports/build.py project|technical|models
Needs Google Chrome. The words are in project.md and technical.md, the drawings in figures.py."""
import html, json, os, re, subprocess, sys
import figures
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(os.path.dirname(here)); which = sys.argv[1]
META = {"project": ("Maal-Milao-Project-Report", "Project report"), "technical": ("Maal-Milao-Technical-Documentation", "Technical documentation"), "models": ("Maal-Milao-Models-and-Accuracy", "Models and accuracy")}
file, name = META[which]
def inline(s):
    s = html.escape(s, quote=False); s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s); s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    return re.sub(r"\[([^\]]+)\]\((https?:[^)]+)\)", r'<a href="\2">\1</a>', s)
text = open(f"{here}/{which}.md").read(); cover, text = text.split("\n===\n", 1); blocks = re.split(r"\n\s*\n", text.strip())
out, toc, fig, tab, ch = [], [], 0, 0, 0; ART = [1, 0, 2, 3, 4, 5, 8]
for b in blocks:
    b = b.strip("\n"); first = b.split("\n")[0]
    if first.startswith("# "):
        ch += 1; t, s = first[2:].split(" | "); toc.append((ch, t, s))
        out.append(f'<div class="band" id="c{ch}" data-name="{ch}. {html.escape(t)}" style="--art:url(art/wide{ART[ch % 7]}.jpg)"><i>Chapter {ch}</i><h1>{inline(t)}</h1><p>{inline(s)}</p></div>')
    elif first.startswith("## "): out.append(f"<h2>{inline(first[3:])}</h2>")
    elif first.startswith("### "): out.append(f"<h3>{inline(first[4:])}</h3>")
    elif first.startswith("!toc"): out.append("<!--toc-->")
    elif first.startswith("!img "): fig += 1; p, c, w = first[5:].split(" | "); out.append(f'<figure class="block"><img src="../../{p}" style="width:{w}"><div class="cap"><b>Figure {fig}.</b> {inline(c)}</div></figure>')
    elif first.startswith("!fig "): fig += 1; p, c = first[5:].split(" | "); out.append(f'<figure class="block"><div class="fig">{getattr(figures, p)()}</div><div class="cap"><b>Figure {fig}.</b> {inline(c)}</div></figure>')
    elif first.startswith("!stats "): out.append('<div class="stats">' + "".join("<div><b>%s</b><span>%s</span></div>" % tuple(map(inline, x.split("|"))) for x in first[7:].split(" ;; ")) + "</div>")
    elif first.startswith("> "):
        red = first.startswith("> !"); t, s = " ".join(l[2:] for l in b.split("\n")).lstrip("!").split(" | "); out.append(f'<div class="note{" red" if red else ""}"><p><b class="t">{inline(t)}</b> {inline(s)}</p></div>')
    elif first.startswith("```"): out.append("<pre>" + html.escape("\n".join(b.split("\n")[1:-1])) + "</pre>")
    elif first.startswith("|"):
        rows = [[c.strip() for c in l.strip().strip("|").split("|")] for l in b.split("\n")]; w = None
        if re.fullmatch(r"[\d ]+", rows[0][0]): w = rows.pop(0)[0].split()
        cols = "<colgroup>" + "".join(f'<col style="width:{x}%">' for x in w) + "</colgroup>" if w else ""
        out.append(f"<table>{cols}<thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in rows[0]) + "</tr></thead><tbody>" + "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in rows[1:]) + "</tbody></table>")
    elif re.match(r"(- |1\. )", first): tag = "ul" if first[0] == "-" else "ol"; out.append(f"<{tag}>" + "".join("<li>" + inline(re.sub(r"^(- |\d+\. )", "", l)) + "</li>" for l in b.split("\n")) + f"</{tag}>")
    else: out.append("<p>" + inline(b.replace("\n", " ")) + "</p>")
tocs = '<div class="toc">' + "".join(f'<a href="#c{n}"><i>{n:02d}</i><b>{inline(t)}</b><span>{inline(s.split(". ")[0].rstrip("."))}</span><u data-to="c{n}"></u></a>' for n, t, s in toc) + "</div>"
c = dict(l.split(": ", 1) for l in cover.strip().split("\n"))
stats = "".join("<div><b>%s</b><span>%s</span></div>" % tuple(map(inline, x.split("|"))) for x in c["stats"].split(" ;; "))
cov = f'<section class="page cover"><div class="tag"><span>{c["tag"]}</span><span>{c["date"]}</span></div><div class="main"><div class="hi">माल मिलाओ</div><h1>{c["title"]}</h1><p>{inline(c["about"])}</p><div class="stats">{stats}</div></div><div class="end"><span><b>Team Outliers</b><br>Swayam Panchal · Jeevesh Bodhani<br>Rishit Lahoti · Shreyas Kale</span><span style="text-align:right"><b>Try it, read it</b><br><a href="https://maal-milao.vercel.app">maal-milao.vercel.app</a><br><a href="https://github.com/SDP42/maal-milao">github.com/SDP42/maal-milao</a></span></div></section>'
meta = html.escape(json.dumps({"name": name, "title": f"Maal Milao: {name}", "first": "At a glance"}))
page = f'<!doctype html><html lang="en"><meta charset="utf-8"><title>Maal Milao: {name}</title><link rel="stylesheet" href="style.css"><body>{cov}<div id="src" data-meta="{meta}">{"".join(out).replace("<!--toc-->", tocs)}</div><script src="paginate.js"></script></body></html>'
tmp = f"{here}/.{which}.html"; open(tmp, "w").write(page); os.makedirs(f"{root}/public/reports", exist_ok=True); pdf = f"{root}/public/reports/{file}.pdf"
r = json.loads(subprocess.run(["node", f"{here}/print.mjs", tmp, pdf], capture_output=True, text=True, timeout=100).stdout); os.remove(tmp)
print(name, "| pages", r["pages"], "| space left at the end (page, before, after):", [g for g in r["gaps"] if g[2] > 14] if r["pages"] > 0 else r["gaps"])
print(round(os.path.getsize(pdf) / 1e6, 2), "MB", pdf)
