// Opens a page in Chrome, waits until paginate.js is done, prints it to PDF. usage: node print.mjs page.html out.pdf
import { spawn } from "node:child_process"; import { mkdtempSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const [page, out] = process.argv.slice(2), port = 9500 + (process.pid % 300), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--disable-gpu", "--allow-file-access-from-files", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "maal-"))}`, "about:blank"], { stdio: "ignore" });
let list; for (let i = 0; i < 60 && !list; i++) { await wait(200); list = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const open = new Map(); ws.onmessage = (e) => { const d = JSON.parse(e.data); open.get(d.id)?.(d.result ?? d.error); };
const cmd = (method, params = {}) => new Promise((r) => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await cmd("Page.navigate", { url: `file://${page}` });
let report; for (let i = 0; i < 150 && !report; i++) { await wait(200); report = (await cmd("Runtime.evaluate", { expression: "document.body?.dataset.report" })).result?.value; }
const pdf = await cmd("Page.printToPDF", { printBackground: true, preferCSSPageSize: true, generateTaggedPDF: true, generateDocumentOutline: true });
writeFileSync(out, Buffer.from(pdf.data, "base64")); console.log(report ?? '{"pages":0,"gaps":"not laid out in 30 seconds"}'); chrome.kill(); process.exit(0);
