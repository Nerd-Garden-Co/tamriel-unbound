// DR-0 PHASE 0 EVIDENCE GATE 
// "Project files/dfo_rust_wasm_tauri_standard_validation_v7.md"). This is NOT the
// tools/perfProbe.mjs browser harness - that boots the plain Vite dev server in a bare
// Playwright/Chromium page. Phase 0 specifically needs the REAL ELECTRON SHELL the user's
// 5GB/4fps reports were filed against (app/main.cjs), because the hypothesis under test
// (IPC overhead, GL leaks, webview helper-process overhead) only exists in that shell, not in
// a browser tab. Scope per v7 §3: measure and rank-attribute, do not fix, do not touch WASM.
//
// Run:
//   VITE_TUO_CHANNEL=dev VITE_TUO_PROBE_DOORS=1 npm run build   # Electron serves the BUILT dist/, not the dev server;
//                                       # a probe build, since a release bundle refuses ?shot (onlineLane.js releaseBuild)
//   ARENA2_PATH="E:/GOG Galaxy/Daggerfall/arena2" node tools/phase0ElectronProbe.mjs
//
// Env:
//   ARENA2_PATH     REQUIRED - the real ARENA2 folder (whole-install check, 7 files; v7 §8
//                   "ARENA2 compatibility"). Borrowed, never copied: the probe only writes a
//                   config.json pointer at it, same as app/main.cjs's own "Locate ARENA2" door.
//   SCENES          default city,road,dungeon (matches perfProbe.mjs's own scene set, so a
//                   decoder A/B later can be run through EITHER harness and compared)
//   SECONDS         default 8 - seconds sampled per scene after it settles
//   OUT             where to append DR-0 rows (default: tools/out/dr0-phase0.ndjson)
//   TUO_PHASE0_NO_MITIGATIONS=1   forwarded into app/main.cjs - v7 §3 "GPU and flag control":
//                   "The baseline MUST be run with and without the repo's existing GPU and V8
//                   mitigations" (PERF-GPU1 force_high_performance_gpu, PERF-GC1
//                   --max-semi-space-size=32). Run the probe twice, once with this unset and
//                   once with it set to '1', and diff the two OUT files - that diff IS the
//                   "ranked attribution" v7 §3 asks for on the mitigations' own effect.
//
// What this measures that tools/perfProbe.mjs does NOT (perfProbe is a bare Vite/Playwright
// page with no IPC, no webview helper processes, and no GL-resource accounting at all):
//   - process-tree RSS: EVERY process under the launched Electron's own PID (main, GPU process,
//     renderer, utility/zygote - whatever Task Manager calls "many Electron child processes"),
//     not just the one Node harness process perfProbe.mjs's rssStartBytes/rssEndBytes read.
//   - GL resource counts: textures/buffers/VAOs/framebuffers CREATED vs DELETED, read from a
//     counting wrapper installed on WebGL2RenderingContext.prototype BEFORE any game code runs
//     (page.addInitScript fires before the page's own scripts, so renderer.js's
//     canvas.getContext('webgl2', ...) call returns the wrapped prototype's methods already in
//     place - this requires zero production source changes).
// Both are the v7 §3 measurements tools/perfProbe.mjs's DR-0 pass (B-019) left out: it added
// JS heap + its OWN process RSS, not the Electron process TREE's, and never touched GL counts.
import { _electron } from 'playwright';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'app', 'package.json'));
const electronPath = require('electron');
const APP_VERSION = JSON.parse(fs.readFileSync(path.join(root, 'app', 'package.json'), 'utf8')).version;

const ARENA2_PATH = process.env.ARENA2_PATH;
if (!ARENA2_PATH || !fs.existsSync(ARENA2_PATH)) {
  console.error('phase0ElectronProbe: ARENA2_PATH must point at a real, whole ARENA2 install (v7 §8).');
  process.exit(1);
}
// v7 §8 "whole ARENA2 (seven files)" check, mirrored from app/lib/arena2Detect.cjs's own
// WHOLE list (appShellProbe.mjs imports the same constant) - fail loudly rather than measure
// a half-populated install and misreport asset-parse cost.
const WHOLE = ['MAPS.BSA', 'BLOCKS.BSA', 'ARCH3D.BSA', 'TEXTURE.000', 'MONSTER.BSA', 'DAGGER.SND', 'ART_PAL.COL'];
const missing = WHOLE.filter((n) => !fs.existsSync(path.join(ARENA2_PATH, n)) && !fs.existsSync(path.join(ARENA2_PATH, n.toLowerCase())));
if (missing.length) { console.error(`phase0ElectronProbe: ARENA2_PATH is missing ${missing.join(', ')} - not a whole install.`); process.exit(1); }

const SECONDS = Math.max(3, Number(process.env.SECONDS || 8));
const WANT = (process.env.SCENES || 'city,road,dungeon').split(',').map((s) => s.trim()).filter(Boolean);
const OUT = process.env.OUT || path.join(root, 'tools', 'out', 'dr0-phase0.ndjson');
const NO_MITIGATIONS = process.env.TUO_PHASE0_NO_MITIGATIONS === '1';
fs.mkdirSync(path.dirname(OUT), { recursive: true });

// Same scene set/query strings as tools/perfProbe.mjs (city/road/dungeon) so a result row here
// is directly comparable to one from that harness - the delta between the two IS the "Electron
// vs. bare browser" IPC/webview-overhead question v7 §2 poses as a hypothesis.
const SCENES = {
  city: 'world&region=Daggerfall&loc=Daggerfall&class=1&novideo&shot&fps',
  road: 'world&spawn=random&class=1&novideo&shot&fps',
  dungeon: 'shot&class=0&fps',
};

/** Poll until `pred` holds or `ms` pass. */
async function waitFor(pred, ms = 20000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await pred()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

/** v7 §3 "Total process-tree RSS (main, renderer, GPU, helpers)": Win32_Process gives every
 *  process in the system with its PPID, so the whole tree under `rootPid` is a BFS walk, not a
 *  single-process read - `app.process()` (Playwright's Electron API) only returns the MAIN
 *  process's Node ChildProcess handle, which is why this needs its own OS-level query. */
function processTreeRssBytes(rootPid) {
  const raw = execFileSync('powershell.exe', [
    '-NoProfile', '-Command',
    'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,WorkingSetSize | ConvertTo-Json -Compress',
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const rows = JSON.parse(raw);
  const byParent = new Map();
  const wsById = new Map();
  for (const r of rows) {
    wsById.set(r.ProcessId, r.WorkingSetSize);
    if (!byParent.has(r.ParentProcessId)) byParent.set(r.ParentProcessId, []);
    byParent.get(r.ParentProcessId).push(r.ProcessId);
  }
  const seen = new Set();
  const stack = [rootPid];
  let total = 0;
  let count = 0;
  while (stack.length) {
    const pid = stack.pop();
    if (seen.has(pid)) continue;
    seen.add(pid);
    if (wsById.has(pid)) { total += wsById.get(pid); count++; }
    for (const child of byParent.get(pid) ?? []) stack.push(child);
  }
  return { totalBytes: total, processCount: count };
}

// v7 §3 "GL resources created vs. deleted: textures, buffers, vertex arrays, framebuffers."
// Installed via addInitScript so it runs before ANY page script, including renderer.js's own
// canvas.getContext('webgl2', ...) call - no production source edit needed for this count.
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

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'dagger-phase0-'));
fs.writeFileSync(path.join(userData, 'config.json'), JSON.stringify({ arena2Path: ARENA2_PATH }));

let app = null;
const rows = [];
try {
  app = await _electron.launch({
    executablePath: electronPath,
    args: ['--no-sandbox', '--play', path.join(root, 'app')],
    env: {
      ...process.env,
      DAGGER_USER_DATA: userData,
      DAGGER_SKIP_ARENA2_PROMPT: '1',
      DAGGER_NO_UPDATE_CHECK: '1',
      TUO_PHASE0_NO_MITIGATIONS: NO_MITIGATIONS ? '1' : '',
    },
  });
  const rootPid = app.process().pid;
  const isGame = (w) => w.url().startsWith('dagger://game/');
  await waitFor(() => app.windows().some(isGame));
  const page = app.windows().find(isGame);
  if (!page) throw new Error(`no game window (windows: ${app.windows().map((w) => w.url()).join(', ')})`);
  await page.addInitScript(GL_COUNTER_INIT_SCRIPT);
  await page.waitForLoadState('domcontentloaded');

  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  for (const name of WANT) {
    const query = SCENES[name];
    if (!query) { console.warn(`phase0ElectronProbe: no scene "${name}"`); continue; }
    const rssStart = processTreeRssBytes(rootPid);
    // GL-counter wrapper must be present before THIS navigation's scripts run too - re-add for
    // every goto, since a full navigation tears down the prior page's JS realm.
    await page.addInitScript(GL_COUNTER_INIT_SCRIPT);
    await page.goto(`dagger://game/play/index.html?${query}`);
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 300000 });
    await page.waitForTimeout(1000);   // first second after settling is the stream's tail, not the scene
    const heapStart = await page.evaluate(() => { const m = performance.memory; return m ? { used: m.usedJSHeapSize, limit: m.jsHeapSizeLimit } : null; });

    const samples = [];
    for (let s = 0; s < SECONDS; s++) {
      await page.waitForTimeout(1000);
      const st = await page.evaluate(() => (window.__fpsStats ? window.__fpsStats() : null));
      if (st) samples.push(st);
    }
    const mean = (k) => { const v = samples.map((s) => s[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const worst = (k) => { const v = samples.map((s) => s[k]).filter((x) => x != null); return v.length ? Math.max(...v) : null; };

    const heapEnd = await page.evaluate(() => { const m = performance.memory; return m ? { used: m.usedJSHeapSize } : null; });
    const glCounts = await page.evaluate(() => window.__glCounts ?? null);
    const rssEnd = processTreeRssBytes(rootPid);

    const mb = (b) => (b == null ? null : Math.round(b / (1024 * 1024) * 10) / 10);
    const row = {
      kind: 'phase0', scene: name, mitigations: !NO_MITIGATIONS,
      fps: mean('fps'), frameMs: mean('meanMs'), frameWorstMs: worst('worstMs'),
      scriptMs: mean('scriptMs'), scriptWorstMs: worst('scriptWorstMs'),
      draws: mean('draws'), binds: mean('binds'), errors: errors.splice(0).length,
      heapStartMb: mb(heapStart?.used), heapEndMb: mb(heapEnd?.used),
      heapDriftMb: (heapStart && heapEnd) ? mb(heapEnd.used - heapStart.used) : null,
      heapLimitMb: mb(heapStart?.limit),
      processTreeRssStartMb: mb(rssStart.totalBytes), processTreeRssEndMb: mb(rssEnd.totalBytes),
      processTreeRssDeltaMb: mb(rssEnd.totalBytes - rssStart.totalBytes),
      processCountStart: rssStart.processCount, processCountEnd: rssEnd.processCount,
      glCounts,
      glLeaks: glCounts ? Object.fromEntries(Object.entries(glCounts).map(([k, v]) => [k, v.created - v.deleted])) : null,
    };
    rows.push(row);
    const f = (x, d = 1) => (x == null ? '-' : Number(x).toFixed(d));
    console.log(`${name.padEnd(8)} ${f(row.fps, 0).padStart(4)} fps  frame ${f(row.frameMs)} ms  tree-RSS ${f(row.processTreeRssEndMb)} MB (delta ${row.processTreeRssDeltaMb >= 0 ? '+' : ''}${f(row.processTreeRssDeltaMb)})  procs ${row.processCountEnd}  heap ${f(row.heapEndMb)} MB${row.errors ? `  errors ${row.errors}` : ''}`);
    if (row.glLeaks) console.log(`         GL net (created-deleted): texture ${row.glLeaks.texture}  buffer ${row.glLeaks.buffer}  VAO ${row.glLeaks.vertexArray}  FBO ${row.glLeaks.framebuffer}`);
  }
} finally {
  if (app) await app.close().catch(() => {});
  fs.rmSync(userData, { recursive: true, force: true });
}

if (rows.length) {
  const at = new Date().toISOString();
  fs.appendFileSync(OUT, rows.map((r) => JSON.stringify({ at, ...r })).join('\n') + '\n');
}

// v7 §3 exit-criteria report: ranked attribution, not a fix.
console.log('\n── DR-0 PHASE 0 (ELECTRON) EXIT-CRITERIA REPORT ─────────────');
console.log(`mitigations: ${NO_MITIGATIONS ? 'OFF (TUO_PHASE0_NO_MITIGATIONS=1)' : 'ON (default PERF-GPU1 + PERF-GC1)'}`);
const RSS_LEAK_THRESHOLD_MB = 50;
const rssSuspects = rows.filter((r) => r.processTreeRssDeltaMb > RSS_LEAK_THRESHOLD_MB).sort((a, b) => b.processTreeRssDeltaMb - a.processTreeRssDeltaMb);
if (rssSuspects.length) console.log(`SUSPICIOUS (process-tree RSS > ${RSS_LEAK_THRESHOLD_MB} MB): ${rssSuspects.map((s) => `${s.scene} +${s.processTreeRssDeltaMb} MB`).join(', ')}`);
else console.log('All scenes within process-tree RSS threshold.');
const glSuspects = rows.filter((r) => r.glLeaks && Object.values(r.glLeaks).some((n) => n > 0));
if (glSuspects.length) {
  for (const r of glSuspects) console.log(`GL RESOURCE LEAK in ${r.scene}: ${JSON.stringify(r.glLeaks)} (non-zero = created without a matching delete across this scene)`);
} else console.log('No net GL resource growth (created === deleted for texture/buffer/VAO/FBO) in any scene.');
console.log('Per v7 §3 decision rule: if GL leaks or process-tree RSS dominate here, a Rust/WASM decoder');
console.log('will not resolve the problem on its own - compare against a TUO_PHASE0_NO_MITIGATIONS=1 run');
console.log('and against tools/perfProbe.mjs\'s bare-browser numbers before attributing cause to decoding.');
console.log(`rows appended to ${OUT}`);
console.log('───────────────────────────────────────────────────────────');

const bad = rows.filter((r) => !(r.fps > 0) || r.errors).map((r) => r.scene);
if (bad.length || rows.length !== WANT.length) {
  console.error(`phase0ElectronProbe: no measurement for ${bad.join(', ') || 'a scene'}`);
  process.exit(1);
}
