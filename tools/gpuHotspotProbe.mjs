// GPU-CONTAINER HOTSPOT PROBE: city/road walking pass (PLAY) on the container's hardware GPU, real ARENA2; run via tools/gpu-probe/run-gpu-probe.sh.
// Env: SCENES=city,road  PROBE_SECONDS=25  VW=960 VH=540  OUT=tools/out/gpu-hotspots.json. Every page call is under a timeout: a stalled page is RECORDED, not waited on forever.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ARENA2_PATH = process.env.ARENA2_PATH;
if (!ARENA2_PATH || !fs.existsSync(ARENA2_PATH)) { console.error('gpuHotspotProbe: ARENA2_PATH must point at a real ARENA2 install.'); process.exit(1); }
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const SECONDS = Math.max(5, Number(process.env.PROBE_SECONDS || 25));
const WANT = (process.env.SCENES || 'city,road').split(',').map((s) => s.trim()).filter(Boolean);
const VW = Number(process.env.VW || 960), VH = Number(process.env.VH || 540);
const OUT = process.env.OUT || path.join(ROOT, 'tools', 'out', 'gpu-hotspots.json');
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const T0 = Date.now();
const log = (m) => console.log(`[+${Math.round((Date.now() - T0) / 1000)}s] ${m}`);
const PORT = 5243;
const SCENES = {
  city: 'world&region=Daggerfall&loc=Daggerfall&class=1&novideo&shot&play&perf=cpu',
  road: 'world&spawn=random&class=1&novideo&shot&play&perf=cpu',
};
const PIXEL_M = 819.2;   // one terrain pixel: crossing one recentres the floating origin, so positions WRAP by this
const wrap = (d) => d - PIXEL_M * Math.round(d / PIXEL_M);
const pathLength = (pts) => { let t = 0; for (let i = 1; i < pts.length; i++) t += Math.hypot(wrap(pts[i][0] - pts[i - 1][0]), wrap(pts[i][2] - pts[i - 1][2])); return t; };
const pct = (a, p) => (a.length ? a[Math.min(a.length - 1, Math.max(0, Math.ceil((p / 100) * a.length) - 1))] : null);
const r2 = (x) => +x.toFixed(2);
const safe = (p, ms = 30000) => Promise.race([p, new Promise((r) => setTimeout(() => r('TIMEOUT'), ms))]);
function summarize(dt, lt) {
  const v = dt.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  if (!v.length) return null;
  const period = pct(v, 50);
  return { frames: v.length, periodMs: r2(period), p50: r2(pct(v, 50)), p95: r2(pct(v, 95)), p99: r2(pct(v, 99)), maxMs: r2(v[v.length - 1]),
    over2x: v.filter((x) => x > 2 * period).length, over4x: v.filter((x) => x > 4 * period).length, over50ms: v.filter((x) => x > 50).length, over1s: v.filter((x) => x > 1000).length,
    longTasks: { n: lt.length, totalMs: r2(lt.reduce((a, b) => a + b, 0)), maxMs: r2(Math.max(0, ...lt)) } };
}

const server = await createServer({ root: ROOT, server: { port: PORT, strictPort: true, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=gl-egl', '--disable-gpu-sandbox', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const rows = [];
try {
  for (const scene of WANT) {
    log(`${scene}: start`);
    const page = await (await browser.newContext({ viewport: { width: VW, height: VH } })).newPage();
    const errors = [], notes = [], overlayPops = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('dialog', (d) => { d.dismiss().catch(() => {}); });
    page.on('console', (m) => { const t = m.text(); if (t.includes('random spawn')) notes.push(t); });
    const ev = (fn, ms) => safe(page.evaluate(fn), ms);
    // Tutorial pages and the opening quest window chain one after another and swallow movement keys: clear them until none stands for 3 s running.
    const clearOverlays = async (maxMs = 60000) => {
      const until = Date.now() + maxMs; let cleared = 0, quiet = 0;
      while (Date.now() < until && quiet < 3) {
        const o = await ev(() => window.__overlayKind?.(), 15000);
        if (!o || o === 'none' || o === 'TIMEOUT') { quiet++; await page.waitForTimeout(1000); continue; }
        quiet = 0; cleared++;
        await page.waitForTimeout(700); await safe(page.keyboard.press('Space'), 10000);
      }
      return cleared;
    };
    const posOf = () => ev(() => (window.__player?.pos ? [...window.__player.pos] : null), 30000);
    try {
      log(`${scene}: goto`);
      await page.goto(`http://localhost:${PORT}/play/?${SCENES[scene]}`);
      await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 600000 });
      log(`${scene}: __shotReady`);
      const preCleared = await clearOverlays();
      log(`${scene}: overlays cleared (${preCleared}); starting walk`);
      const renderer = await ev(() => { const c = document.createElement('canvas'); const gl = c.getContext('webgl2'); const e = gl?.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; });
      await ev(() => {
        window.__ft = { dt: [], lt: [], start: performance.now() };
        let last = performance.now();
        const loop = (now) => { window.__ft.dt.push(now - last); last = now; requestAnimationFrame(loop); };
        requestAnimationFrame(loop);
        try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ft.lt.push(e.duration); }).observe({ entryTypes: ['longtask'] }); } catch { /* none */ }
      });
      const pos = []; const first = await posOf(); if (Array.isArray(first)) pos.push(first);
      await safe(page.mouse.click(VW / 2, VH / 2), 10000);
      await safe(page.keyboard.down('KeyW'), 10000);
      const t0 = Date.now(); let stalls = 0, s = 0;
      while ((Date.now() - t0) / 1000 < SECONDS) {
        await page.waitForTimeout(1000); s++;
        const p = await posOf();
        if (!Array.isArray(p)) { stalls++; log(`${scene}: position read stalled (${stalls})`); continue; }
        pos.push(p);
        const ov = await ev(() => window.__overlayKind?.(), 15000);
        if (ov && ov !== 'none' && ov !== 'TIMEOUT') { await safe(page.keyboard.up('KeyW'), 10000); overlayPops.push({ atSecond: s, kind: ov }); await clearOverlays(30000); await safe(page.keyboard.down('KeyW'), 10000); }
        if (s % 5 === 0) log(`${scene}: walk ${Math.round((Date.now() - t0) / 1000)}s/${SECONDS}s moved so far ${r2(pathLength(pos))} m, y=${p[1].toFixed(1)}`);
      }
      await safe(page.keyboard.up('KeyW'), 10000);
      const got = await ev(() => ({ dt: window.__ft.dt.slice(), lt: window.__ft.lt.slice() }), 60000);
      const ys = pos.map((q) => q[1]); const y0 = ys[0];
      rows.push({ scene, renderer, viewport: [VW, VH], notes, preCleared, overlayPops, errors: errors.length, errorSample: errors.slice(0, 3), samples: pos.length, stalledReads: stalls,
        moved: r2(pathLength(pos)), startY: y0, yMin: Math.min(...ys), yMax: Math.max(...ys), fellThrough: ys.length > 0 && Math.min(...ys) < y0 - 50,
        ft: got === 'TIMEOUT' ? null : summarize(got.dt.slice(5), got.lt) });
      const r = rows[rows.length - 1];
      log(`${scene}: gpu ${r.renderer}`);
      log(`${scene}: moved ${r.moved} m over ${r.samples} samples (${r.stalledReads} stalled reads), y ${r.yMin}..${r.yMax}${r.fellThrough ? '  FELL THROUGH THE WORLD' : ''}, errors ${r.errors}, overlays popped mid-walk ${r.overlayPops.length}x`);
      if (r.ft) log(`${scene}: frame time p50 ${r.ft.p50} p95 ${r.ft.p95} p99 ${r.ft.p99} max ${r.ft.maxMs} ms | >50ms ${r.ft.over50ms} >1s ${r.ft.over1s} of ${r.ft.frames} frames | long tasks ${r.ft.longTasks.n} (${r.ft.longTasks.totalMs} ms)`);
    } catch (e) {
      console.error(`  FAILED ${scene}: ${e.message}`);
      rows.push({ scene, failed: e.message });
    } finally { await safe(page.context().close(), 15000); }
  }
} finally {
  fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), seconds: SECONDS, rows }, null, 2));
  log(`wrote ${OUT}`);
  await safe(browser.close(), 15000);
  await safe(server.close(), 15000);
}
process.exit(rows.some((r) => r.failed) ? 1 : 0);
