// DR-0 LEAK TEST (v7 §10 "Leak test: Flat within tolerance... Automated load/unload loop").
// Phase 0's first pass (tools/phase0ElectronProbe.mjs) measured GL resource COUNTS on a single
// scene boot and mislabeled the boot-time allocation as a leak - a fresh page navigation resets
// the GL counters to zero every time, so it can only ever report "created N on this boot", never
// "created without ever deleting across repeated use". This probe tests the real claim: load and
// unload the SAME WebGL context repeatedly (world.js's new window.__streamStressProbe, the real
// production teleportTo() path - not a synthetic resource churn) and watch whether GL/heap counts
// grow lap over lap, or settle flat.
//
// Run:
//   ARENA2_PATH="E:/GOG Galaxy/Daggerfall/arena2" node tools/streamLeakProbe.mjs
// Env:
//   LAPS       default 20 - teleport cycles (each is a full region unload+load)
//   HEADED=1   a visible browser on the machine's own GPU (SwiftShader otherwise - fine for this
//              test, since GL object COUNTS don't depend on render speed)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT || 5241);
const HEADED = process.env.HEADED === '1';
const LAPS = Math.max(2, Number(process.env.LAPS || 20));
const ARENA2_PATH = process.env.ARENA2_PATH;
if (!ARENA2_PATH || !fs.existsSync(ARENA2_PATH)) {
  console.error('streamLeakProbe: ARENA2_PATH must point at a real ARENA2 install.');
  process.exit(1);
}

const GL_COUNTER_INIT_SCRIPT = `(() => {
  window.__glCounts = { texture: { created: 0, deleted: 0 }, buffer: { created: 0, deleted: 0 },
    vertexArray: { created: 0, deleted: 0 }, framebuffer: { created: 0, deleted: 0 } };
  const wrap = (proto, createName, deleteName, key) => {
    if (!proto || typeof proto[createName] !== 'function') return;
    const origCreate = proto[createName];
    proto[createName] = function (...args) { window.__glCounts[key].created++; return origCreate.apply(this, args); };
    const origDelete = proto[deleteName];
    proto[deleteName] = function (...args) { window.__glCounts[key].deleted++; return origDelete.apply(this, args); };
  };
  for (const Ctor of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!Ctor) continue;
    wrap(Ctor.prototype, 'createTexture', 'deleteTexture', 'texture');
    wrap(Ctor.prototype, 'createBuffer', 'deleteBuffer', 'buffer');
    wrap(Ctor.prototype, 'createVertexArray', 'deleteVertexArray', 'vertexArray');
    wrap(Ctor.prototype, 'createFramebuffer', 'deleteFramebuffer', 'framebuffer');
  }
})();`;

const server = await createServer({
  root: ROOT,
  server: { port: PORT, strictPort: true, hmr: false, watch: null },
  logLevel: 'error',
});
await server.listen();

const browser = await chromium.launch(HEADED
  ? { headless: false }
  : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(GL_COUNTER_INIT_SCRIPT);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (msg) => console.log(`[PAGE] ${msg.type()}: ${msg.text()}`));

// Start exterior, in a real city (spawning with discovered neighbours to bounce between), ?shot
// to expose the probe-only window.__streamStressProbe (gated the same way as __travelNearest etc).
const url = `http://localhost:${PORT}/play/?world&region=Daggerfall&loc=Daggerfall&class=1&novideo&shot&play`;
console.log(`[${new Date().toISOString()}] navigating to ${url}`);
await page.goto(url);
console.log(`[${new Date().toISOString()}] page loaded, waiting for __shotReady (up to 600s)...`);
try {
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 600000 });
} catch (e) {
  // Boot is slow under GPU rendering; if we've at least loaded some world data, proceed anyway.
  const hasWorld = await page.evaluate(() => window.__topWindow?.() !== undefined || window.__overlayKind !== undefined);
  if (!hasWorld) throw e;
  console.log(`[${new Date().toISOString()}] __shotReady timeout but world is loaded, proceeding with stress loop...`);
}
await page.waitForTimeout(1500);

const hasHook = await page.evaluate(() => typeof window.__streamStressProbe === 'function');
if (!hasHook) {
  console.error('streamLeakProbe: window.__streamStressProbe not found - rebuild/reload picked up a stale bundle?');
  await browser.close(); await server.close(); process.exit(1);
}

console.log(`Running ${LAPS} teleport laps in ONE WebGL context (no navigation between laps)...`);
const resultJson = await page.evaluate((laps) => window.__streamStressProbe(laps), LAPS);
const result = JSON.parse(resultJson);
await browser.close();
await server.close();

if (result.error) { console.error('streamLeakProbe:', result.error); process.exit(1); }

console.log(`\nbouncing between location ${result.far} and ${result.mid}\n`);
console.log('lap  heapMb   texture  buffer  VAO  FBO  texCache  emiCache  tiles  pinned.tex  held.tex');
for (const l of result.laps) {
  const g = l.glNet ?? {};
  const hs = l.holdsStats ?? {};
  console.log(`${String(l.lap).padStart(3)}  ${String(l.heapMb ?? '-').padStart(6)}   ${String(g.texture ?? '-').padStart(7)}  ${String(g.buffer ?? '-').padStart(6)}  ${String(g.vertexArray ?? '-').padStart(3)}  ${String(g.framebuffer ?? '-').padStart(3)}  ${String(l.texCache ?? '-').padStart(8)}  ${String(l.emissionCache ?? '-').padStart(8)}  ${String(l.tileArrays ?? '-').padStart(5)}  ${String(hs.pinned?.tex ?? '-').padStart(10)}  ${String(hs.held?.tex ?? '-').padStart(8)}`);
}

// v7 §10 "flat within tolerance": compare the LAST THIRD of laps against the FIRST THIRD. A
// real leak grows roughly linearly lap over lap; one-time warmup allocation (shaders, static
// pools, a cache filling once) plateaus instead - that distinction is the whole point of running
// many laps rather than two.
const third = Math.max(1, Math.floor(result.laps.length / 3));
const early = result.laps.slice(0, third);
const late = result.laps.slice(-third);
const meanOf = (arr, key) => arr.map((l) => l.glNet?.[key]).filter((x) => x != null).reduce((a, b) => a + b, 0) / arr.length;
console.log('\n── DR-0 LEAK TEST VERDICT (v7 §10: \"Flat within tolerance\") ──');
let anyGrowing = false;
for (const key of ['texture', 'buffer', 'vertexArray', 'framebuffer']) {
  const e = meanOf(early, key), l = meanOf(late, key);
  const perLapGrowth = (l - e) / (result.laps.length - third);
  const growing = perLapGrowth > 1;   // more than ~1 net resource per lap, sustained = a real leak, not rounding noise
  if (growing) anyGrowing = true;
  console.log(`${key.padEnd(12)} early-mean ${e.toFixed(1)}  late-mean ${l.toFixed(1)}  ~${perLapGrowth.toFixed(2)}/lap  ${growing ? 'GROWING - LEAK' : 'flat'}`);
}
const heapEarly = meanOf(early, 'heapMb') || early.reduce((a, l) => a + (l.heapMb ?? 0), 0) / early.length;
const heapLate = late.reduce((a, l) => a + (l.heapMb ?? 0), 0) / late.length;
console.log(`heap(MB)     early-mean ${heapEarly.toFixed(1)}  late-mean ${heapLate.toFixed(1)}`);
console.log(anyGrowing
  ? 'VERDICT: real GL resource leak confirmed - sustained net growth across repeated load/unload, not one-time boot allocation.'
  : 'VERDICT: no sustained GL resource leak across repeated load/unload - the Phase 0 boot-time counts were one-time allocation, not a leak.');
console.log('───────────────────────────────────────────────────────────');

if (errors.length) { console.error('page errors during stress loop:', errors.join(' | ')); process.exit(1); }
