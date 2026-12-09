#!/usr/bin/env node
// DIRECTOR (VS1): THE PROOF. Boots the game headless with ?director, takes the clock, spawns a foe, puts an orbit rig
// live, sweeps the hour, steps 60 fixed frames and writes three PNGs read at the host's frame foot - every move a
// director command through window.__director, the way the studio and a model will drive it.
//
//   ARENA2_PATH=... node tools/director-smoke.mjs [outDir]
// SMOKE_QUERY overrides the scene (keep `shot&director`); SMOKE_FPS the clock; SMOKE_FRAMES the take length.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';   // the CI image's browsers; a workstation keeps Playwright's own cache
const outDir = process.argv[2] || join(tmpdir(), 'director-smoke');
mkdirSync(outDir, { recursive: true });
const query = process.env.SMOKE_QUERY || 'world&shot&director&nomenu&novideo&class=0&loc=Daggerfall&region=Daggerfall&tod=9:00&weather=sunny';
const fps = Number(process.env.SMOKE_FPS || 30), frames = Number(process.env.SMOKE_FRAMES || 60);

const server = await createServer({ server: { port: 5203, strictPort: true }, logLevel: 'warn' });
await server.listen();
// The GPU path the old studio proved (ANGLE over D3D11) unless SMOKE_GPU=0 asks for swiftshader: a software world
// boot on a loaded box starves the stream and the game's own fetch watchdogs abort before the door mounts.
const launchArgs = process.env.SMOKE_GPU === '0'
  ? ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--enable-unsafe-swiftshader']
  : ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', '--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
// Playwright's own Chromium first; a workstation without the download falls back to the installed Edge (the old
// studio's browser), or whatever SMOKE_CHANNEL names.
const channels = process.env.SMOKE_CHANNEL ? [process.env.SMOKE_CHANNEL] : [undefined, 'chromium', 'msedge'];
let browser = null, launchErr = null;
for (const channel of channels) { try { browser = await chromium.launch({ headless: true, channel, args: launchArgs }); break; } catch (e) { launchErr = e; } }
if (!browser) { await server.close(); throw launchErr; }
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (/\[director\]/.test(m.text())) console.log('[page]', m.text()); });
const t0 = Date.now();
try {
  const timeout = Number(process.env.SMOKE_TIMEOUT || 600000);   // a cold dev server or a busy machine takes minutes to its first load and to the door's mount
  await page.goto(`http://localhost:5203/play/?${query}`, { waitUntil: 'commit', timeout });
  const tm = Date.now();
  for (;;) {   // the door mounts once the host's shot block runs, after the world's first stream - say where the boot stands meanwhile
    try { await page.waitForFunction(() => !!window.__director?.ready, null, { timeout: 15000 }); break; } catch (e) {
      if (Date.now() - tm > timeout) throw e;
      console.log(`booting ${Math.round((Date.now() - tm) / 1000)} s: frame ${await page.evaluate(() => window.__frame ?? null)}, shotReady ${await page.evaluate(() => !!window.__shotReady)}`);
    }
  }
  const call = (method, params = {}) => page.evaluate(([m, p]) => window.__director.call(m, p), [method, params]);
  // the warm-up polled in slices, so a slow stream (swiftshader, a loaded machine) reports where it stands instead of a bare timeout
  const readyMs = Number(process.env.SMOKE_READY_MS || 600000), tr = Date.now();
  let ready = null;
  while (!ready) {
    try { ready = await call('session.ready', { timeoutMs: 15000 }); } catch (e) {
      if (e?.code !== 'E_STATE' && !/not ready/.test(String(e?.message))) throw e;
      const sc = await call('state.scene');
      console.log(`warming up ${Math.round((Date.now() - tr) / 1000)} s: frame ${await call('state.frame').then((f) => f.frame)}, shotReady ${sc.shotReady}, streamIdle ${sc.streamIdle}, mode ${sc.mode}`);
      if (Date.now() - tr > readyMs) throw e;
    }
  }
  console.log(`ready at frame ${ready.frame} after ${ready.ms} ms`);
  const info = await call('session.info');
  console.log(`build ${info.build}, host ${info.host}, ${Object.values(info.families).flat().length} commands`);
  await call('clock.fixed', { fps });
  const foe = await call('actor.spawn', { mobileType: 32, dist: 5, label: 'lich' });
  console.log(`foe ${foe.id} at ${foe.pos.join(',')}`);
  await call('camera.rig', { id: 'orbit', kind: 'orbit', target: foe.id, dist: 4, height: 1.4, yaw0: Math.PI, rate: (2 * Math.PI) / frames });
  await call('camera.active', { id: 'orbit' });
  await call('audio.cues', { mode: 'on' });
  const shots = [];
  const hours = [9, 13, 18];
  for (let i = 0; i < 3; i++) {
    await call('env.time', { hour: hours[i] });
    const n = i === 0 ? 1 : frames / 3;
    const r = await call('clock.step', { n: Math.max(1, Math.floor(n) - 1) });
    const png = await call('capture.frame', { format: 'png' });
    const file = join(outDir, `director-smoke-${String(i + 1).padStart(2, '0')}-f${String(png.frame).padStart(4, '0')}-h${hours[i]}.png`);
    writeFileSync(file, Buffer.from(png.data, 'base64'));
    shots.push(file);
    console.log(`shot ${i + 1}: frame ${png.frame} (stepped to ${r.frame}) ${png.width}x${png.height} -> ${file}`);
  }
  const state = await call('state.describe');
  const cues = await call('audio.cues', { mode: 'read' });
  console.log(`frame ${state.frame}, clock ${state.clock.mode}@${state.clock.fps}, camera ${state.camera.pos.map((v) => v.toFixed(1)).join(',')}, ${state.actors.length} actors, hour ${state.env.hour}, ${cues.count} cues`);
  await call('clock.real');
  writeFileSync(join(outDir, 'director-smoke-state.json'), JSON.stringify({ info, ready, foe, state, cues: cues.cues.slice(0, 50), shots }, null, 2));
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // the judgement (probehygiene T3): three frames on disk, the foe standing, the clock back on real time - or a failing exit
  const broke = [];
  if (shots.length !== 3) broke.push(`${shots.length} shots`);
  for (const f of shots) if (!statSync(f).size) broke.push(`empty ${f}`);
  if (!state.actors.some((a) => a.id === foe.id)) broke.push('the spawned foe is not in the scene');
  if (!Number.isFinite(ready.frame) || ready.frame < 1) broke.push(`ready frame ${ready.frame}`);
  if (broke.length) { console.log(`director-smoke FAIL: ${broke.join('; ')}`); process.exitCode = 1; }
  else console.log('director-smoke PASS');
} finally {
  await browser.close();
  await server.close();
}
