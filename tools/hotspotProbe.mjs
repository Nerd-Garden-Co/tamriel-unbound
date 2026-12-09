// HOTSPOT PROBE (DR-0 follow-up): where does a frame's time actually go? Drives the REAL Electron shell on the machine's

// own GPU and reads the game's existing instruments - no production source change:

//   gpu  : ?perf=zones  EXT_disjoint_timer_query per render pass (perfMeter.js)  -> "[perf] gpu T | pass ms | ... | draws N"

//   cpu  : ?perf=cpu    main-thread phase spans (same mark() sites)              -> "[perf] cpu T | phase ms | ..."

//   js   : CDP Profiler sampling, self-time per function and per file - names recovered through dist/assets/*.js.map when the build has

//          them (npx vite build --sourcemap), else the minified names stand

//   ftmove: the same, with the player RUNNING forward (W + Shift) the whole time and turning every few seconds, so streaming, builds and

//          collision run - the standing-still pass cannot see them. The distance really covered is recorded; a run that did not move is flagged.

//   ft   : clean frame-time pass (no ?perf, no profiler): rAF interval percentiles p50/p95/p99/max, count of frames over 2x and 4x the

//          display period, and main-thread long tasks (>50 ms) - the stutter an FPS mean hides

// The two ?perf arms cannot run together (perfMeter.js), and a profiler perturbs timing, so each (scene, pass) is its own

// fresh Electron launch: no state carried between passes, and the numbers are comparable across runs.

//

// Run:  VITE_TUO_CHANNEL=dev VITE_TUO_PROBE_DOORS=1 npm run build && ARENA2_PATH="E:/GOG Galaxy/Daggerfall/arena2" node tools/hotspotProbe.mjs
//       A probe build: a release bundle refuses ?shot and the other doors below (systems/online/onlineLane.js releaseBuild).

// Env:  SCENES=city,road,dungeon  PASSES=gpu,cpu,js  SECONDS=15  OUT=tools/out/hotspots.json

//       TUO_PHASE0_NO_MITIGATIONS=1  runs with the existing GPU/GC switches off (A/B)

import { _electron } from 'playwright';

import { createRequire } from 'node:module';

import fs from 'node:fs';

import os from 'node:os';

import path from 'node:path';

import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const electronPath = createRequire(path.join(root, 'app', 'package.json'))('electron');

const ARENA2_PATH = process.env.ARENA2_PATH;

if (!ARENA2_PATH || !fs.existsSync(ARENA2_PATH)) { console.error('hotspotProbe: ARENA2_PATH must point at a real ARENA2 install.'); process.exit(1); }

const SECONDS = Math.max(5, Number(process.env.SECONDS || 15));

const WANT = (process.env.SCENES || 'city,road,dungeon').split(',').map((s) => s.trim()).filter(Boolean);

const PASSES = (process.env.PASSES || 'ft,ftmove,gpu,cpu,js').split(',').map((s) => s.trim()).filter(Boolean);

const OUT = process.env.OUT || path.join(root, 'tools', 'out', 'hotspots.json');

const NO_MITIGATIONS = process.env.TUO_PHASE0_NO_MITIGATIONS === '1';

fs.mkdirSync(path.dirname(OUT), { recursive: true });

const SCENES = {

  city: 'world&region=Daggerfall&loc=Daggerfall&class=1&novideo&shot&fps&perf=cpu',

  road: 'world&spawn=random&class=1&novideo&shot&fps&perf=cpu',

  dungeon: 'shot&class=0&fps',

};

const PASS_QUERY = { gpu: '&perf=zones', cpu: '&perf=cpu', js: '', ft: '', ftmove: '', spikes: '&perf=cpu&perf=frames' };   // spikes: PERF-FRAMES, every frame over 2x the median with its phases

// PLAY=1 adds &play: WITHOUT it a ?shot scene boots the free-fly camera (world.js: walkMode = play || (!fly && !shot)), so the

// player motor, collision and ground-follow never run and the numbers are not gameplay's. A baseline for play wants PLAY=1.

const PLAY = process.env.PLAY === '1' ? '&play' : '';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(pred, ms = 30000) {

  const until = Date.now() + ms;

  while (Date.now() < until) { if (await pred()) return true; await sleep(100); }

  return false;

}

/** "[perf] gpu 12.3ms | shadow 4.1 | world 3.0 | draws 812" -> { clock, totalMs, zones: {name: ms}, draws } */

export function parsePerfLine(text) {

  const m = /^\[perf\]\s+(.*)$/.exec(text);

  if (!m) return null;

  const parts = m[1].split('|').map((s) => s.trim());

  const head = /^(gpu|cpu)\s+([\d.]+)ms$/.exec(parts[0]);

  if (!head) return { clock: /^gpu n\/a/.test(parts[0]) ? 'gpu-n/a' : null, totalMs: null, zones: {}, draws: null };

  const zones = {};

  let draws = null;

  for (const p of parts.slice(1)) {

    const d = /^draws\s+(\d+)$/.exec(p);

    if (d) { draws = Number(d[1]); continue; }

    const z = /^(\S+)\s+([\d.]+)$/.exec(p);

    if (z) zones[z[1]] = Number(z[2]);

  }

  return { clock: head[1], totalMs: Number(head[2]), zones, draws };

}

/** Self-time per function from a V8 CPU profile: sample i owns timeDeltas[i+1] (the interval to the next sample). */

export function selfTimes(profile, resolve = () => null) {

  const byId = new Map(profile.nodes.map((n) => [n.id, n]));

  const self = new Map();

  const { samples, timeDeltas } = profile;

  for (let i = 0; i < samples.length; i++) {

    const n = byId.get(samples[i]);

    if (!n) continue;

    const cf = n.callFrame;

    const key = resolve(cf) ?? `${cf.functionName || '(anon)'} @ ${(cf.url || '').replace(/^.*\/(assets|src)\//, '$1/')}:${cf.lineNumber + 1}`;

    const dt = (timeDeltas[i + 1] ?? timeDeltas[i] ?? 0) / 1000;

    self.set(key, (self.get(key) ?? 0) + dt);

  }

  return self;

}

/** Who calls the heaviest functions: for each of the `names` keys, the calling chains (up to `depth` frames) ranked by the self-time

 *  spent in it under that chain. A flat self-time list says WHAT is hot; this says WHICH CALLER makes it so. */

export function callersOf(profile, resolve, names, depth = 3) {

  const byId = new Map(profile.nodes.map((n) => [n.id, n]));

  const parent = new Map();

  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);

  const keyOf = (n) => resolve?.(n.callFrame) ?? `${n.callFrame.functionName || '(anon)'} @ ${(n.callFrame.url || '').replace(/^.*\/(assets|src)\//, '$1/')}:${n.callFrame.lineNumber + 1}`;

  const want = new Set(names);

  const out = new Map(names.map((k) => [k, new Map()]));

  const { samples, timeDeltas } = profile;

  for (let i = 0; i < samples.length; i++) {

    const n = byId.get(samples[i]);

    if (!n) continue;

    const k = keyOf(n);

    if (!want.has(k)) continue;

    const dt = (timeDeltas[i + 1] ?? timeDeltas[i] ?? 0) / 1000;

    const chain = [];

    for (let id = parent.get(n.id), d = 0; id != null && d < depth; id = parent.get(id), d++) chain.push(keyOf(byId.get(id)).replace(/ @ .*\//, ' @ '));

    const ck = chain.join(' < ') || '(root)';

    const m = out.get(k);

    m.set(ck, (m.get(ck) ?? 0) + dt);

  }

  return Object.fromEntries([...out].map(([k, m]) => [k, [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, ms]) => ({ via: c, ms: +ms.toFixed(1) }))]));

}

/** Ground distance covered across successive player positions. A terrain pixel is 819.2 m wide (128 tiles x 6.4) and the world re-centres

 *  on a pixel crossing, so a step can read as a +-819.2 m jump; each step is unwrapped to its nearest equivalent before it is summed. */

export const PIXEL_M = 819.2;

export function pathLength(points) {

  const wrap = (d) => d - PIXEL_M * Math.round(d / PIXEL_M);

  let total = 0;

  for (let i = 1; i < points.length; i++) total += Math.hypot(wrap(points[i][0] - points[i - 1][0]), wrap(points[i][2] - points[i - 1][2]));

  return total;

}

/** nearest-rank percentile of an ascending array. */

export const percentile = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))] : null);

/** The frame-time summary from rAF interval samples (ms): the display period is the median, a hitch is a multiple of it. */

export function frameTimeSummary(intervals, longTasks = []) {

  const v = intervals.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);

  if (!v.length) return null;

  const period = percentile(v, 50);

  const r = (x) => +x.toFixed(2);

  return { frames: v.length, periodMs: r(period), p50: r(percentile(v, 50)), p95: r(percentile(v, 95)), p99: r(percentile(v, 99)), p999: r(percentile(v, 99.9)), maxMs: r(v[v.length - 1]),

    over2x: v.filter((x) => x > 2 * period).length, over4x: v.filter((x) => x > 4 * period).length, over50ms: v.filter((x) => x > 50).length,

    longTasks: { n: longTasks.length, totalMs: r(longTasks.reduce((a, b) => a + b, 0)), maxMs: r(Math.max(0, ...longTasks)) } };

}

/** Loads dist/assets/<file>.map once per bundle and answers original name/position for a minified frame; null when no map. */

function makeSymbolicator(distDir) {

  let SMC = null;

  try { SMC = createRequire(import.meta.url)('source-map-js').SourceMapConsumer; } catch { return { resolve: () => null, mapped: () => 0 }; }

  const cache = new Map();

  let hits = 0;

  const consumerFor = (file) => {

    if (cache.has(file)) return cache.get(file);

    let c = null;

    try { c = new SMC(JSON.parse(fs.readFileSync(path.join(distDir, 'assets', `${file}.map`), 'utf8'))); } catch { /* no map for this bundle */ }

    cache.set(file, c);

    return c;

  };

  return {

    resolve(cf) {

      const m = /\/assets\/([^/?#]+\.js)$/.exec(cf.url || '');

      if (!m) return null;

      const c = consumerFor(m[1]);

      if (!c) return null;

      const o = c.originalPositionFor({ line: cf.lineNumber + 1, column: cf.columnNumber });

      if (!o || !o.source) return null;

      hits++;

      return `${o.name || cf.functionName || '(anon)'} @ ${o.source.replace(/^(\.\.\/)+/, '')}:${o.line}`;

    },

    mapped: () => hits,

  };

}

async function runPass(scene, pass) {

  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'dagger-hotspot-'));

  fs.writeFileSync(path.join(userData, 'config.json'), JSON.stringify({ arena2Path: ARENA2_PATH }));

  let app = null;

  try {

    app = await _electron.launch({

      executablePath: electronPath,

      args: ['--no-sandbox', '--play', path.join(root, 'app')],

      env: { ...process.env, DAGGER_USER_DATA: userData, DAGGER_SKIP_ARENA2_PROMPT: '1', DAGGER_NO_UPDATE_CHECK: '1', TUO_PHASE0_NO_MITIGATIONS: NO_MITIGATIONS ? '1' : '' },

    });

    const isGame = (w) => w.url().startsWith('dagger://game/');

    await waitFor(() => app.windows().some(isGame));

    const page = app.windows().find(isGame);

    if (!page) throw new Error('no game window');

    page.on('dialog', (d) => { d.dismiss().catch(() => {}); });   // a beforeunload on navigation must not crash the run

    const perfLines = [];

    const errors = [];

    
    page.on('console', (msg) => { const t = msg.text(); if (t.startsWith('[perf]')) perfLines.push({ at: Date.now(), text: t }); });

    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(`dagger://game/play/index.html?${SCENES[scene]}${PLAY}${PASS_QUERY[pass]}`);

    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 300000 });

    await page.waitForTimeout(2000);   // the stream's tail is not the scene

    perfLines.length = 0;

    let pos0 = null;

    if (pass === 'ftmove') {

      pos0 = [await page.evaluate(() => (window.__player?.pos ? [...window.__player.pos] : null))];

      await page.mouse.click(640, 360).catch(() => {});   // focus the canvas without pointer-lock dependence

      await page.keyboard.down('Shift'); await page.keyboard.down('KeyW');

    }

    if (pass === 'ft' || pass === 'ftmove') {

      await page.evaluate(() => {

        window.__ft = { dt: [], lt: [] };

        let last = performance.now();

        const loop = (now) => { window.__ft.dt.push(now - last); last = now; requestAnimationFrame(loop); };

        requestAnimationFrame(loop);

        try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ft.lt.push(e.duration); }).observe({ entryTypes: ['longtask'] }); } catch { /* longtask unsupported */ }

      });

    }

    let cdp = null;

    if (pass === 'js') {

      cdp = await page.context().newCDPSession(page);

      await cdp.send('Profiler.enable');

      await cdp.send('Profiler.setSamplingInterval', { interval: 250 });   // microseconds

      await cdp.send('Profiler.start');

    }

    const fps = [];

    for (let s = 0; s < SECONDS; s++) {

      await page.waitForTimeout(1000);

      if (pass === 'ftmove') pos0.push(await page.evaluate(() => (window.__player?.pos ? [...window.__player.pos] : null)));

      if (pass === 'ftmove' && s % 4 === 3) { await page.keyboard.down('KeyD'); await page.waitForTimeout(250); await page.keyboard.up('KeyD'); }   // a bend, so the run is not one straight stream

      const st = await page.evaluate(() => (window.__fpsStats ? window.__fpsStats() : null));

      if (st) fps.push(st);

    }

    const gpuName = await page.evaluate(() => (window.__fpsStats?.() ?? {}).gpu ?? null);

    const row = { scene, pass, walk: !!PLAY, mitigations: !NO_MITIGATIONS, gpu: gpuName, errors: errors.length };

    row.stallTrace = { perfSamples: perfLines.length, records: perfLines.slice(0, 500), note: 'CPU phases are 120-frame means, not individual stall-frame attribution.' };
    if (pass === 'spikes') {   // PERF-FRAMES: which phase caused each slow frame (`[perf] spike TOTAL (median M) | phase ms | ...`)
      const hits = perfLines.map(({ text }) => /^\[perf\] spike ([\d.]+)ms \(median ([\d.]+)ms\) \| (\w+) ([\d.]+)/.exec(text)).filter(Boolean);
      const byPhase = {};
      for (const m of hits) byPhase[m[3]] = (byPhase[m[3]] ?? 0) + 1;
      row.spikes = { count: hits.length, worstMs: hits.length ? Math.max(...hits.map((m) => +m[1])) : 0, topPhaseCounts: byPhase };
    }

    const mean = (k) => { const v = fps.map((s) => s[k]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

    row.frame = { fps: mean('fps'), meanMs: mean('meanMs'), scriptMs: mean('scriptMs'), inFrameMs: mean('scriptInFrameMs'), beforeMs: mean('scriptBeforeMs'), streamMs: mean('scriptStreamMs'), draws: mean('draws'), binds: mean('binds') };

    if (pass === 'ft' || pass === 'ftmove') {

      const got = await page.evaluate(() => window.__ft);

      if (pass === 'ftmove') {

        await page.keyboard.up('KeyW'); await page.keyboard.up('Shift');

        const pts = pos0.filter(Boolean);

        row.moved = pts.length > 1 ? +pathLength(pts).toFixed(1) : null;

        row.speedMps = row.moved != null ? +(row.moved / SECONDS).toFixed(2) : null;

        row.yRange = pts.length ? [+Math.min(...pts.map((q) => q[1])).toFixed(2), +Math.max(...pts.map((q) => q[1])).toFixed(2)] : null;   // a fall or a launch shows here

        row.ranOk = row.moved != null && row.moved > 20;   // a metre-scale shuffle is not a run

      }

      row.ft = frameTimeSummary(got.dt.slice(5), got.lt);   // the first frames are the collector's own start

    } else if (pass === 'js') {

      const { profile } = await cdp.send('Profiler.stop');

      const sym = makeSymbolicator(path.join(root, 'dist'));

      const self = selfTimes(profile, sym.resolve);

      const totalMs = [...self.values()].reduce((a, b) => a + b, 0);

      const topKeys = [...self.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).filter((k) => !/^\((program|idle|garbage collector)\)/.test(k)).slice(0, 12);

      row.callers = callersOf(profile, sym.resolve, topKeys);

      row.js = { sourcemapped: sym.mapped() > 0, sampledMs: totalMs, top: [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([fn, ms]) => ({ fn, ms: +ms.toFixed(1), pct: +(100 * ms / totalMs).toFixed(1) })) };

    } else {

      const parsed = perfLines.map(({ text }) => parsePerfLine(text)).filter(Boolean);

      row.lines = parsed.length;

      row.perfN = parsed.filter((p) => p.totalMs != null).length;

      if (pass === 'gpu' && parsed.length && !row.perfN) row.gpuTimerUnavailable = true;

      const acc = {};

      for (const p of parsed) for (const [z, ms] of Object.entries(p.zones)) (acc[z] ??= []).push(ms);

      row.zones = Object.entries(acc).map(([z, v]) => ({ zone: z, meanMs: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(3), n: v.length })).sort((a, b) => b.meanMs - a.meanMs);

      row.totalMs = parsed.filter((p) => p.totalMs != null).length ? +(parsed.filter((p) => p.totalMs != null).reduce((a, p) => a + p.totalMs, 0) / parsed.filter((p) => p.totalMs != null).length).toFixed(3) : null;

      row.draws = parsed.filter((p) => p.draws != null).length ? +(parsed.filter((p) => p.draws != null).reduce((a, p) => a + p.draws, 0) / parsed.filter((p) => p.draws != null).length).toFixed(0) : null;

    }

    return row;

  } finally {

    if (app) await app.close().catch(() => {});

    fs.rmSync(userData, { recursive: true, force: true });

  }

}

if (isMain(import.meta.url)) {

  const rows = [];

  for (const scene of WANT) {

    if (!SCENES[scene]) { console.warn(`hotspotProbe: no scene "${scene}"`); continue; }

    for (const pass of PASSES) {

      if (!(pass in PASS_QUERY)) { console.warn(`hotspotProbe: no pass "${pass}"`); continue; }

      console.log(`[${new Date().toISOString()}] ${scene} / ${pass} ...`);

      try {

        const row = await runPass(scene, pass);

        rows.push(row);

        const f = row.frame;

        console.log(`  ${f.fps?.toFixed(0)} fps  frame ${f.meanMs?.toFixed(1)} ms  script ${f.scriptMs?.toFixed(1)} (in-frame ${f.inFrameMs?.toFixed(1)} / before ${f.beforeMs?.toFixed(1)} / stream ${f.streamMs?.toFixed(1)})  draws ${f.draws?.toFixed(0)}  errors ${row.errors}`);

        if (row.zones) console.log(`  ${pass} total ${row.totalMs ?? 'n/a'} ms over ${row.perfN ?? 0} windows${row.gpuTimerUnavailable ? '  (GPU TIMER UNAVAILABLE)' : ''}: ` + row.zones.slice(0, 8).map((z) => `${z.zone} ${z.meanMs}`).join(' | '));

        if (pass === 'ftmove') console.log(`  moved ${row.moved} m in ${SECONDS}s (${row.speedMps} m/s, y ${row.yRange?.join('..')})${row.ranOk ? '' : '  (DID NOT REALLY MOVE - treat as a standing-still row)'}`);

        if (row.ft) console.log(`  frame time: p50 ${row.ft.p50}  p95 ${row.ft.p95}  p99 ${row.ft.p99}  p99.9 ${row.ft.p999}  max ${row.ft.maxMs} ms  |  >2x period ${row.ft.over2x}  >4x ${row.ft.over4x}  >50ms ${row.ft.over50ms} of ${row.ft.frames}  |  long tasks ${row.ft.longTasks.n} (${row.ft.longTasks.totalMs} ms, max ${row.ft.longTasks.maxMs})`);

        if (row.js) console.log(`  js (${row.js.sourcemapped ? 'sourcemapped' : 'MINIFIED NAMES'}) top: ` + row.js.top.slice(0, 5).map((t) => `${t.fn} ${t.pct}%`).join(' | '));

      } catch (e) {

        console.error(`  FAILED ${scene}/${pass}: ${e.message}`);

        rows.push({ scene, pass, failed: e.message });

      }

    }

  }

  fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), seconds: SECONDS, rows }, null, 2));

  console.log(`\nwrote ${OUT}`);

  const failed = rows.filter((r) => r.failed);

  if (failed.length) { console.error(`hotspotProbe: ${failed.length} pass(es) failed`); process.exit(1); }

}

