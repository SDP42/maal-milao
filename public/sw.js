// Keeps the screens on the device, so the app opens with no internet. Anything from /api is never kept.
const CACHE = "maal-milao-v1";
// Our own speech model is large, so it is kept apart and only fetched again when its version changes.
const EARS = "maal-milao-ears-2";
const PAGES = ["/", "/aaj", "/dukaan", "/bahi", "/aage", "/dashboard", "/shuru"];

/** Every script, style and font a file names, and the files those name in turn. Some screens load their code only when opened. */
async function saveFiles(cache, text, seen) {
  const names = [...text.matchAll(/(?:\/_next\/)?static\/(?:chunks|media|css)\/[\w.~()-]+\.(?:js|css|woff2)/g)].map((m) => (m[0].startsWith("/") ? m[0] : `/_next/${m[0]}`));
  await Promise.all([...new Set(names)].map(async (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    try {
      const reply = (await cache.match(name)) ?? (await fetch(name));
      if (!reply.ok) return;
      await cache.put(name, reply.clone());
      if (name.endsWith(".js")) await saveFiles(cache, await reply.text(), seen);
    } catch { /* kept the next time it is used */ }
  }));
}
/** Moving between screens asks for a screen's data, not its page. Without a kept copy the app starts again and the microphone goes off. */
const dataKey = (path, part) => `${path}?kept=${encodeURIComponent(part ?? "all")}`;
async function saveData(cache, path) {
  await Promise.all([null, "/_tree"].map(async (part) => {
    const reply = await fetch(path, { cache: "reload", headers: { RSC: "1", ...(part && { "Next-Router-Prefetch": "1", "Next-Router-Segment-Prefetch": part }) } });
    if (reply.ok) await cache.put(dataKey(path, part), reply);
  })).catch(() => {});
}
async function savePage(cache, path, seen) {
  await saveData(cache, path);
  const reply = await fetch(path, { cache: "reload" });
  if (!reply.ok) return;
  await cache.put(path, reply.clone());
  await saveFiles(cache, await reply.text(), seen);
}
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => { const seen = new Set(); return Promise.all([...PAGES.map((p) => savePage(c, p, seen)), c.addAll(["/lane.webp", "/lane-tall.webp"]).catch(() => {})]); }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== CACHE && k !== EARS).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const scripts = (text) => [...new Set(text.match(/static\/chunks\/[\w.~()-]+\.js/g))].sort().join();
/** The page itself. When it belongs to a newer version of the app, every screen is kept again, so all of them match. */
async function page(event, path) {
  const cache = await caches.open(CACHE), old = await cache.match(path);
  const reply = await fresh(event.request, path);
  if (old && reply.url && reply.ok) {
    const now = reply.clone();
    event.waitUntil((async () => {
      if (scripts(await now.text()) === scripts(await old.text())) return;
      const seen = new Set();
      await Promise.all(PAGES.map((p) => savePage(cache, p, seen)));
    })().catch(() => {}));
  }
  return reply;
}
async function data(request, path) {
  const cache = await caches.open(CACHE), part = request.headers.get("Next-Router-Segment-Prefetch");
  try {
    const reply = await fetch(request);
    // A whole answer can leave out what the screen before it already had, so only the parts are kept from here.
    if (reply.ok && part) cache.put(dataKey(path, part), reply.clone()).catch(() => {});
    return reply;
  } catch (error) {
    const kept = await cache.match(dataKey(path, part));
    if (kept) return kept;
    throw error;
  }
}
/** New from the internet when there is one, otherwise the copy kept here. */
async function fresh(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const reply = await fetch(request);
    if (reply.ok) cache.put(key, reply.clone()).catch(() => {});
    return reply;
  } catch (error) {
    const kept = await cache.match(key);
    if (kept) return kept;
    throw error;
  }
}
/** The model files are large, so each is received whole before it is stored. Storing a half-read file fails on some devices. */
async function keptWhole(event) {
  const cache = await caches.open(EARS);
  const kept = await cache.match(event.request);
  if (kept) return kept;
  const reply = await fetch(event.request);
  if (!reply.ok) return reply;
  const bytes = await reply.arrayBuffer();
  const copy = () => new Response(bytes, { headers: { "Content-Type": reply.headers.get("Content-Type") ?? "application/octet-stream" } });
  event.waitUntil(cache.put(event.request, copy()).catch(() => {}));
  return copy();
}
async function keptFirst(request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request);
  if (kept) return kept;
  const reply = await fetch(request);
  // A phone with no room left cannot keep the file, but must still be able to use it now.
  if (reply.ok) cache.put(request, reply.clone()).catch(() => {});
  return reply;
}
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/_next/static/")) return e.respondWith(keptFirst(e.request));
  if (url.pathname.startsWith("/ears/")) return e.respondWith(keptWhole(e));
  // Only the owner's own screens. Links with a private code are never kept.
  if (e.request.mode === "navigate") { if (PAGES.includes(url.pathname)) e.respondWith(page(e, url.pathname)); return; }
  if (e.request.headers.get("RSC")) { if (PAGES.includes(url.pathname)) e.respondWith(data(e.request, url.pathname)); return; }
  if (/^\/(lang|samples|icons)\/|^\/lane(-tall)?\.webp$/.test(url.pathname)) e.respondWith(fresh(e.request, url.pathname));
});
