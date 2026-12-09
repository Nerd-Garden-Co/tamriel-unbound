// GO-GATEWAY real-browser E2E (dev tool; driven by backend-go cmd/tuo-server gosession_browser_e2e_test.go).
// Two Chromium contexts (separate cookie jars) load the REAL src/net/goGateway.js as ES modules, fetch the
// `__Host-tuo_ws_ticket` cookie from the real account service (credentialed CORS), and open the real gateway
// WebSocket with the cookie only. Must see each other move and chat; a page on a non-allowlisted origin must be refused.
// Default: everything is http://localhost (a secure context for Secure/__Host- cookies); NOT a TLS/HAProxy run.
// TLS mode (GO_TLS_CERT + GO_TLS_KEY set): the page servers are https://localhost and Chromium ignores the self-signed
// certificate errors (the rig's own cert); point GO_ACCOUNT_URL / GO_GATEWAY_URL at https:// / wss:// edge listeners.
// Node's own fetch (login) trusts the rig cert through NODE_EXTRA_CA_CERTS. Env: GO_PAGE_PORT GO_OTHER_PORT
// GO_ACCOUNT_URL GO_GATEWAY_URL GO_PASSWORD GO_{A,B}_USER GO_{A,B}_CHAR GO_{A,B}_NAME [GO_TLS_CERT GO_TLS_KEY].
import http from 'node:http';
import https from 'node:https';
import { readFile } from 'node:fs/promises';
import { join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const env = (k) => { const v = process.env[k]; if (!v) { console.error(`missing ${k}`); process.exit(2); } return v; };
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PAGE_PORT = Number(env('GO_PAGE_PORT')), OTHER_PORT = Number(env('GO_OTHER_PORT'));
const ACCOUNT = env('GO_ACCOUNT_URL'), GATEWAY = env('GO_GATEWAY_URL'), PASS = env('GO_PASSWORD');
const TLS = process.env.GO_TLS_CERT && process.env.GO_TLS_KEY ? { cert: await readFile(process.env.GO_TLS_CERT), key: await readFile(process.env.GO_TLS_KEY) } : null;
const SCHEME = TLS ? 'https' : 'http';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (msg, extra = {}) => { console.log(JSON.stringify({ ok: false, msg, ...extra })); process.exit(1); };

// The page loads the REAL goGateway.js import graph from disk, and nothing else: walk the static imports and the
// new URL(<relative path>, import.meta.url) targets (a Worker's script is fetched by URL, not imported).
async function resolveGraph(entry) {
  const out = new Map();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop();
    if (out.has(file)) continue;
    let body;
    try { body = await readFile(file, 'utf8'); } catch { continue; }   // a specifier matched inside a comment, not a real import
    out.set(file, body);
    if (file.endsWith('.json')) continue;
    for (const m of body.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.[^'"]+)['"]/g)) {
      let target = normalize(join(file, '..', m[1]));
      if (!/\.(m?js|json)$/.test(target)) target += '.js';
      queue.push(target);
    }
    for (const m of body.matchAll(/\bnew\s+URL\(\s*['"](\.[^'"]+\.m?js)['"]\s*,\s*import\.meta\.url/g)) queue.push(normalize(join(file, '..', m[1])));
  }
  return out;
}
const MODULES = await resolveGraph(join(ROOT, 'src', 'net', 'goGateway.js'));
console.error(`[modules] ${MODULES.size} files in the goGateway import graph`);

function serve(port) {
  const handler = (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/blank.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<!doctype html><title>go</title>'); return; }
    const hit = MODULES.get(normalize(join(ROOT, url.pathname)));
    if (!hit) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': url.pathname.endsWith('.json') ? 'application/json' : 'text/javascript' }); res.end(hit);
  };
  const s = TLS ? https.createServer(TLS, handler) : http.createServer(handler);
  return new Promise((ok) => s.listen(port, '127.0.0.1', () => ok(s)));
}

async function login(user) {
  const r = await fetch(`${ACCOUNT}/v1/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user, password: PASS }) });
  if (!r.ok) throw new Error(`login ${user}: ${r.status}`);
  return (await r.json()).session_token;
}

const servers = [await serve(PAGE_PORT), await serve(OTHER_PORT)];
const browser = await chromium.launch();
// Every Worker a page builds, by value: its url, its type, the beat it was told, the errors it raised and the beats it sent.
// The still-input clock (goKeepalive.js keepEvery) falls back to the page timer when its worker fails to start, and the
// session works either way, so only these records tell the worker path from the fallback.
const WORKER_PROBE = () => {
  const seen = (window.__workers = []);
  const Native = window.Worker;
  if (typeof Native !== 'function') return;
  window.Worker = class extends Native {
    constructor(url, opts) {
      super(url, opts);
      const rec = { url: String(url), type: opts?.type ?? 'classic', told: null, errors: 0, beats: 0 };
      seen.push(rec);
      this.addEventListener('error', () => { rec.errors++; });
      this.addEventListener('message', (e) => { if (e.data === 'tick') rec.beats++; });
      const post = this.postMessage.bind(this);
      this.postMessage = (m, ...rest) => { rec.told = m; return post(m, ...rest); };
    }
  };
};
const newCtx = async () => {
  const ctx = await browser.newContext(TLS ? { ignoreHTTPSErrors: true } : {});
  await ctx.addInitScript(WORKER_PROBE);
  return ctx;
};
const wsUrls = [];
async function open(tag, origin) {
  const ctx = await newCtx();
  const page = await ctx.newPage();
  page.on('websocket', (w) => wsUrls.push(w.url()));
  page.on('console', (m) => { if (m.type() === 'error') console.error(`[${tag}] console: ${m.text()}`); });
  page.on('requestfailed', (r) => console.error(`[${tag}] requestfailed ${r.url()} ${r.failure()?.errorText}`));
  page.on('pageerror', (e) => console.error(`[${tag}] pageerror: ${e.message}`));
  await page.goto(`${origin}/blank.html`);
  const bearer = await login(env(`GO_${tag}_USER`));
  await page.evaluate(async ({ account, gateway, bearer, character }) => {
    const m = await import('/src/net/goGateway.js');
    const s = new m.GoSession({
      url: gateway, name: 'x', id: `br-${Math.random().toString(36).slice(2, 8)}`, secret: `br-secret-${Math.random().toString(36).slice(2, 10)}`,
      ticketSource: m.accountTicketSource({ accountUrl: account, bearer: () => bearer, characterId: character, mode: 'cookie' }),
    });
    s.chats = []; s.onChat = (l) => s.chats.push(l);
    window.__m = m; window.__s = s;
  }, { account: ACCOUNT, gateway: GATEWAY, bearer, character: env(`GO_${tag}_CHAR`) });
  return { ctx, page };
}
const call = (p, fn, arg) => p.evaluate(fn, arg);

// ── negative: a non-allowlisted origin cannot obtain the cookie ──
{
  const bad = await open('A', `${SCHEME}://localhost:${OTHER_PORT}`);
  const refused = await call(bad.page, async () => { try { await window.__s._ticketSource(); return false; } catch { return true; } });
  const cookies = await bad.ctx.cookies();
  if (!refused || cookies.some((c) => c.name === '__Host-tuo_ws_ticket')) fail('hostile origin was not refused', { refused, cookies: cookies.map((c) => c.name) });
  await bad.ctx.close();
}

const A = await open('A', `${SCHEME}://localhost:${PAGE_PORT}`);
const B = await open('B', `${SCHEME}://localhost:${PAGE_PORT}`);
const start = { x: 1000, y: 0, z: 1000, yaw: 0, pitch: 0, mv: 0 };
await call(A.page, (p) => window.__s.join(undefined, p), start);
await call(B.page, (p) => window.__s.join(undefined, p), { ...start, x: 1040 });
const ready = async (page) => { for (let i = 0; i < 100; i++) { if (await call(page, () => window.__s.goReady)) return true; await call(page, () => window.__s.tick()); await sleep(50); } return false; };
if (!(await ready(A.page)) || !(await ready(B.page))) fail('not ready', { a: await call(A.page, () => [window.__s.status, window.__s.error]), b: await call(B.page, () => [window.__s.status, window.__s.error]) });

const aCookies = await A.ctx.cookies();
const ticket = aCookies.find((c) => c.name === '__Host-tuo_ws_ticket');   // consumed on connect, cleared or expired
const docCookie = await call(A.page, () => document.cookie);
if (docCookie.includes('tuo_ws_ticket')) fail('ticket cookie is readable from JS (not HttpOnly)');
if (wsUrls.some((u) => /ticket/i.test(u))) fail('ticket appeared in a WebSocket URL', { wsUrls });
const names = await Promise.all([A, B].map((c) => call(c.page, () => window.__s.name)));
if (names[0] !== env('GO_A_NAME') || names[1] !== env('GO_B_NAME')) fail('server-derived names not adopted', { names });

await call(A.page, (p) => window.__s.sendPose(p), start); await call(B.page, (p) => window.__s.sendPose(p), { ...start, x: 1040 });
await sleep(300);
if (!(await call(A.page, () => window.__s.sendChat('hello from a real browser')))) fail('sendChat refused');
let line = null;
for (let i = 0; i < 40 && !line; i++) { line = await call(B.page, () => window.__s.chats[0] ?? null); await sleep(50); }
if (!line || line.text !== 'hello from a real browser' || line.name !== env('GO_A_NAME')) fail('B did not hear A', { line });

const KEEP_WORKER = '/src/net/goKeepaliveWorker.js';
let firstZ = null, lastZ = null, pose = { ...start };
const aId = await call(A.page, () => window.__s.id);
for (let i = 0; i < 40; i++) {
  pose = { ...pose, z: pose.z + 20, mv: 1 };
  await call(A.page, (p) => { window.__s.sendPose(p); window.__s.tick(); }, pose);
  await call(B.page, () => { window.__s.sendPose({ x: 1040, y: 0, z: 1000, yaw: 0, pitch: 0, mv: 0 }); window.__s.tick(); });
  await sleep(110);
  const z = await call(B.page, (id) => window.__s.drawable().find((p) => p.id === id)?.shown?.z ?? null, aId);
  if (z != null) { firstZ ??= z; lastZ = z; }
}
if (firstZ == null) fail('B never drew A', { aId });
if (!(lastZ - firstZ > 40)) fail('B did not see A advance', { firstZ, lastZ });
const checkMs = await call(A.page, () => window.__m.GO_IDLE_CHECK_MS);
const keepers = {};
for (const [tag, c] of [['A', A], ['B', B]]) {
  const read = () => call(c.page, () => window.__workers.map((w) => ({ ...w })));
  let ws = await read();
  for (let i = 0; i < 3 * checkMs / 100 && !(ws.length === 1 && ws[0].beats >= 1); i++) { await sleep(100); ws = await read(); }
  const w = ws[0];
  const shown = c.page.workers().map((x) => x.url());
  if (ws.length !== 1 || !w.url.endsWith(KEEP_WORKER) || w.type !== 'module' || w.told !== checkMs || w.errors !== 0 || w.beats < 1 || !shown.some((u) => u.endsWith(KEEP_WORKER))) {
    fail(`the still-input worker did not run in ${tag} (a page that fell back to its own timer passes every other check here)`, { workers: ws, checkMs, shown });
  }
  keepers[tag] = w.beats;
}
const bId = await call(B.page, () => window.__s.id);
if (!(await call(A.page, (id) => window.__s.drawable().some((p) => p.id === id), bId))) fail('A never drew B');
await A.ctx.close(); await B.ctx.close(); await browser.close(); servers.forEach((s) => s.close());
console.log(JSON.stringify({ ok: true, tls: !!TLS, gateway: GATEWAY, chat: line.text, sender: line.name, bSawAZ: [Math.round(firstZ), Math.round(lastZ)], keepWorkerBeats: keepers, wsUrls: wsUrls.length, ticketCookieLeftOver: !!ticket }));
process.exit(0);
