// Fills A4 pages like a book: paragraphs, lists and tables split, figures wait for the next page while text goes on.
(async () => {
  await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  const src = document.querySelector("#src"), doc = document.body, meta = JSON.parse(src.dataset.meta), report = [];
  let blocks = [...src.children], late = [], page, box, chapter = meta.first, before = meta.first, n = 1;
  const room = () => box.getBoundingClientRect().height - (box.lastElementChild ? box.lastElementChild.getBoundingClientRect().bottom - box.getBoundingClientRect().top + parseFloat(getComputedStyle(box.lastElementChild).marginBottom) : 0);
  const over = () => box.lastElementChild && box.lastElementChild.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom + .5;
  const left = () => box.getBoundingClientRect().bottom - box.lastElementChild.getBoundingClientRect().bottom;
  const spread = () => { // what is left over goes to pictures first, then between blocks, then between lines
    const was = Math.round(left());
    for (const img of box.querySelectorAll("figure img")) { const r = img.getBoundingClientRect(), full = box.clientWidth, gap = left(); if (gap < 14) break; const w = Math.min(full, r.width * (1 + (gap - 4) / r.height)); img.style.width = w + "px"; }
    const kids = [...box.children].slice(1); let gap = left();
    if (gap > 0 && kids.length) { const each = Math.min(13, gap / kids.length); kids.forEach((k) => { k.style.marginTop = parseFloat(getComputedStyle(k).marginTop) + each + "px"; }); }
    gap = left(); if (gap > 4) for (let h = 1.34; h <= 1.5 && left() > 3; h += .01) { box.style.lineHeight = h; if (left() < 0) { box.style.lineHeight = h - .01; break; } }
    report.push([n, was, Math.round(left())]);
  };
  const fresh = () => {
    if (n > 70) throw new Error('stuck at ' + (blocks[0]?.outerHTML ?? late[0]?.outerHTML ?? '').slice(0, 200));
    if (box) spread();
    n++; page = document.createElement("section"); page.className = "page"; page.innerHTML = `<div class="top"><b>माल मिलाओ &nbsp;Maal Milao</b><span></span></div><div class="in"></div><div class="foot"><span>Team Outliers &nbsp;·&nbsp; maal-milao.vercel.app &nbsp;·&nbsp; github.com/SDP42/maal-milao</span><b>${n}</b></div>`;
    doc.append(page); box = page.querySelector(".in"); page.querySelector("span").textContent = `${meta.name}  ·  ${chapter}`;
    const wait = late; late = []; for (const f of wait) if (!put(f)) late.push(f);
  };
  const heads = new Set(["H2", "H3"]);
  /** A new page, taking along a heading or a chapter opening that would be left alone at the foot. */
  const turn = () => { while (box.children.length > 1 && (heads.has(box.lastElementChild.tagName) || box.lastElementChild.classList.contains("band"))) { const h = box.lastElementChild; h.remove(); blocks.unshift(h); if (h.classList.contains("band")) chapter = before; } fresh(); };
  const put = (b) => { box.append(b); if (!over()) return true; b.remove(); return false; };
  /** A picture that nearly fits is made a little smaller, so it stays beside its words. */
  const squeeze = (f, least) => { const img = f.querySelector("img"); if (!img) return false; box.append(f); const r = img.getBoundingClientRect(), past = f.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom, k = (r.height - past - 2) / r.height; if (k >= least) { img.style.width = r.width * k + "px"; if (!over()) return true; } img.style.width = r.width + "px"; f.remove(); return false; };
  const shell = (b) => { const c = b.cloneNode(false); return c; };
  const splitText = (b) => { // words that fit stay, the rest goes on
    const all = b.innerHTML.match(/<[^>]+>|[^<\s]+\s*|\s+/g), a = shell(b); box.append(a);
    const fits = (k) => { let h = all.slice(0, k).join(""); const open = []; for (const m of h.matchAll(/<(\/?)(\w+)[^>]*>/g)) m[1] ? open.pop() : open.push(m[2]); a.innerHTML = h + open.reverse().map((t) => `</${t}>`).join(""); return !over(); };
    let lo = 0, hi = all.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; fits(m) ? (lo = m) : (hi = m - 1); }
    fits(lo); const tags = []; for (const m of all.slice(0, lo).join("").matchAll(/<(\/?)(\w+)[^>]*>/g)) m[1] ? tags.pop() : tags.push(m[2]);
    const rest = shell(b); rest.innerHTML = tags.map((t) => `<${t}>`).join("") + all.slice(lo).join("");
    const line = parseFloat(getComputedStyle(a).lineHeight), tall = a.getBoundingClientRect().height; box.append(rest); const left = rest.getBoundingClientRect().height; rest.remove();
    if (!lo || tall < line * 1.6 || left < line * 1.6) { a.remove(); return null; } a.classList.add("cut"); return rest;
  };
  const splitItems = (b) => {
    const body = b.tagName === "TABLE" ? b.tBodies[0] : b, items = [...body.children], a = b.cloneNode(true), to = b.tagName === "TABLE" ? a.tBodies[0] : a; to.innerHTML = ""; box.append(a); let k = 0;
    for (; k < items.length; k++) { to.append(items[k]); if (over()) { items[k].remove(); break; } }
    const keep = b.tagName === "TABLE" ? 2 : 1; while (k > keep && items.length - k < keep) items[--k].remove();
    if (k < (b.tagName === "TABLE" ? 2 : 1) || items.length - k < (b.tagName === "TABLE" ? 2 : 1)) { a.remove(); body.replaceChildren(...items); return null; }
    if (b.tagName === "OL") b.start = (b.start || 1) + k; body.replaceChildren(...items.slice(k)); return b;
  };

  chapter = meta.first; fresh();
  while (blocks.length) {
    const b = blocks.shift();
    if (b.classList.contains("band")) {
      const name = b.dataset.name; before = chapter; if (late.length) { late = late.filter((f) => !squeeze(f, .45)); if (late.length) fresh(); if (late.length) report.push(["figure after chapter end", name, 99]); }
      box.append(b); const ok = !over() && room() > 62; b.remove(); if (!ok) { const old = chapter; chapter = name; fresh(); chapter = name; }
      chapter = name; if (!box.children.length) page.querySelector(".top span").textContent = `${meta.name}  ·  ${chapter}`; box.append(b);
      document.querySelectorAll(`[data-to="${b.id}"]`).forEach((e) => { e.textContent = n; }); continue;
    }
    if (heads.has(b.tagName)) { box.append(b); const next = blocks[0], need = next && (next.tagName === "TABLE" ? 84 : next.classList.contains("block") ? 0 : heads.has(next.tagName) ? 80 : 46); if (!over() && room() > need) continue; b.remove(); blocks.unshift(b); turn(); continue; }
    if (put(b)) continue;
    if (b.matches("figure")) { if (!squeeze(b, .72)) late.push(b); continue; }
    const rest = b.matches("p") ? splitText(b) : b.matches("ul,ol,table") ? splitItems(b) : null;
    if (rest) { blocks.unshift(rest); fresh(); continue; }
    if (b.matches(".note,.stats,pre")) { // a short later paragraph may fill the space first
      const i = blocks.findIndex((x) => x.classList.contains("band") || heads.has(x.tagName)); const k = blocks.slice(0, i < 0 ? 0 : i).findIndex((x) => x.tagName === "P"); if (k >= 0) { const [p] = blocks.splice(k, 1); blocks.unshift(p, b); continue; }
    }
    blocks.unshift(b); turn();
  }
  while (late.length) fresh(); spread(); src.remove();
  document.querySelectorAll("[data-total]").forEach((e) => { e.textContent = n; });
  document.body.dataset.report = JSON.stringify({ pages: n, gaps: report }); document.title = meta.title;
})().catch((e) => { document.body.dataset.report = JSON.stringify({ pages: -1, gaps: String(e.stack).slice(0, 600) }); });
