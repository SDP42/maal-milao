// Keeps the screens on the device, so the app opens with no internet. Anything from /api is never kept.
const CACHE = "maal-milao-v1";
// Our own speech model is large, so it is kept apart and only fetched again when its version changes.
const EARS = "maal-milao-ears-1";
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
async function savePage(cache, path, seen) {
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

/** New from the internet when there is one, otherwise the copy kept here. */
async function fresh(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const reply = await fetch(request);
    if (reply.ok) await cache.put(key, reply.clone());
    return reply;
  } catch (error) {
    const kept = await cache.match(key);
    if (kept) return kept;
    throw error;
  }
}
async function keptFirst(request, name = CACHE) {
  const cache = await caches.open(name);
  const kept = await cache.match(request);
  if (kept) return kept;
  const reply = await fetch(request);
  if (reply.ok) await cache.put(request, reply.clone());
  return reply;
}
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/_next/static/")) return e.respondWith(keptFirst(e.request));
  if (url.pathname.startsWith("/ears/")) return e.respondWith(keptFirst(e.request, EARS));
  // Only the owner's own screens. Links with a private code are never kept.
  if (e.request.mode === "navigate") { if (PAGES.includes(url.pathname)) e.respondWith(fresh(e.request, url.pathname)); return; }
  if (/^\/(lang|samples|icons)\/|^\/lane(-tall)?\.webp$/.test(url.pathname)) e.respondWith(fresh(e.request, url.pathname));
});
