#!/usr/bin/env node
// BUG-1 (2026-11-29): THE HEADLESS GAMEPLAY SWEEP over the director (src/dev/director) and Playwright. Boots the real game
// on a running vite (never starts one - the servers are the owner's), walks the scenarios README.md lists, and holds four
// invariants every sample: the feet never below the ground under them, no NaN in the player's position, no uncaught page
// error, no stuck state longer than STUCK_S while a move key is held. Every failure is one row of the run's report
// (review/gameplay-validation.{json,md}) - repro URL, the sample that broke, the console tail.
//
//   ARENA2_PATH=... node tools/gameplayValidate/gameplayValidate.mjs --base http://localhost:5176 [--scenario walkout,...]
//                   [--smoke] [--ocean v1|v2|both] [--out review/] [--gpu 0|1] [--keep]
//
// NOT RUN at hand-back (owner 2026-11-29: browser-driven testing is deferred to a faster box) - README.md is the matrix.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? (args[i + 1] ?? true) : dflt; };
const BASE = String(opt('base', 'http://localhost:5176')).replace(/\/$/, '');
const OUT = String(opt('out', 'review'));
const SMOKE = args.includes('--smoke');
const OCEANS = opt('ocean', 'both') === 'both' ? ['v1', 'v2'] : [String(opt('ocean', 'v1'))];
const ONLY = opt('scenario', null) ? String(opt('scenario')).split(',') : null;
const BOOT_MS = Number(process.env.GV_BOOT_MS || 600000);
const STUCK_S = Number(process.env.GV_STUCK_S || 8);
const BELOW_GROUND_M = 0.5;   // the capsule's skin and a step's slack; deeper than this is a fall

/** The towns of the fall-off pins (test/world/streaming_walkout.test.js) - the owner's two first. */
const TOWNS = [
  { region: 'Daggerfall', loc: 'Daggerfall', tod: '12:00' },
  { region: 'Wayrest', loc: 'Wayrest', tod: '17:45' },
  { region: 'Sentinel', loc: 'Sentinel', tod: '9:00' },
];
const YAWS8 = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 4);

const url = (q) => `${BASE}/play/?${q}`;
const townQuery = (t, ocean) => `world&region=${t.region}&loc=${t.loc}&skin=enhanced&tod=${t.tod}&weather=sunny&season=summer&shot&play&director&nomenu&novideo&class=0${ocean === 'v2' ? '&ocean=v2' : ''}`;

const fails = [];
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function boot(page, q) {
  const errors = [];
  page.removeAllListeners('pageerror');
  page.on('pageerror', (e) => errors.push(String(e?.message ?? e)));
  await page.goto(url(q), { waitUntil: 'commit', timeout: BOOT_MS });
  const t0 = Date.now();
  for (;;) {
    try { await page.waitForFunction(() => !!window.__director?.ready, null, { timeout: 15000 }); break; } catch (e) {
      if (Date.now() - t0 > BOOT_MS) throw e;
      log(`booting ${Math.round((Date.now() - t0) / 1000)} s: frame ${await page.evaluate(() => window.__frame ?? null)}`);
    }
  }
  const call = (method, params = {}) => page.evaluate(([m, p]) => window.__director.call(m, p), [method, params]);
  for (;;) {
    try { await call('session.ready', { timeoutMs: 15000 }); break; } catch (e) {
      if (Date.now() - t0 > BOOT_MS) throw e;
      log(`warming up: ${JSON.stringify(await call('state.scene'))}`);
    }
  }
  return { call, errors };
}

/** One sample of the four invariants; a broken one is a fail row with the repro. */
async function sample(ctx, scenario, q, note) {
  const { call, errors } = ctx;
  const p = await call('state.player');
  const feet = p.feet ?? p.pos;
  const g = await call('state.ground', { points: [[feet[0], feet[2]]] }).catch(() => null);
  const ground = g?.heights?.[0] ?? null;
  const scene = await call('state.scene');
  const row = { scenario, note, url: url(q), feet, ground, pixel: scene.pixel, frame: (await call('state.frame')).frame };
  if (feet.some((v) => !Number.isFinite(v))) fails.push({ ...row, invariant: 'nan-position' });
  else if (ground === null && scene.mode === 'exterior') fails.push({ ...row, invariant: 'no-ground-under-feet (unbuilt pixel: the floor is -Infinity)' });
  else if (ground !== null && feet[1] < ground - BELOW_GROUND_M) fails.push({ ...row, invariant: 'below-ground' });
  if (errors.length) { fails.push({ ...row, invariant: 'uncaught-exception', errors: errors.splice(0) }); }
  return row;
}

/** Hold a key for `seconds`, sampling every 0.5 s; a feet position that does not move for STUCK_S is a stuck state. */
async function holdAndWatch(page, ctx, scenario, q, key, seconds, note) {
  await page.keyboard.down(key);
  let last = null, still = 0;
  try {
    for (let t = 0; t < seconds; t += 0.5) {
      await page.waitForTimeout(500);
      const row = await sample(ctx, scenario, q, `${note} t=${t}`);
      if (last && Math.hypot(row.feet[0] - last[0], row.feet[2] - last[2]) < 0.05) still += 0.5; else still = 0;
      if (still >= STUCK_S) { fails.push({ ...row, invariant: `stuck > ${STUCK_S}s with ${key} held` }); break; }
      last = row.feet;
    }
  } finally { await page.keyboard.up(key); }
}

const SCENARIOS = {
  /** The owner's fall-off: spawn in a town, walk out in eight directions, v1 and v2. */
  async walkout(page) {
    for (const ocean of OCEANS) for (const t of SMOKE ? TOWNS.slice(0, 2) : TOWNS) {
      const q = townQuery(t, ocean);
      const ctx = await boot(page, q);
      for (const yaw of SMOKE ? [YAWS8[0], YAWS8[4]] : YAWS8) {
        await ctx.call('session.load', { }).catch(() => null);   // a fresh spawn per direction is a reload; the walk back is not the test
        const c = await boot(page, q);
        await c.call('camera.look', { yaw, pitch: 0 });
        await holdAndWatch(page, c, 'walkout', q, 'KeyW', SMOKE ? 20 : 60, `${t.loc} ${ocean} yaw ${yaw.toFixed(2)}`);
      }
    }
  },
  /** Run, jump, climb: the motor's other arms over the same ground law. */
  async motor(page) {
    const q = townQuery(TOWNS[0], 'v1');
    const ctx = await boot(page, q);
    await page.keyboard.down('ShiftLeft');
    await holdAndWatch(page, ctx, 'motor', q, 'KeyW', 15, 'run');
    await page.keyboard.up('ShiftLeft');
    for (let i = 0; i < 5; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(800); await sample(ctx, 'motor', q, `jump ${i}`); }
  },
  /** The day/night and weather turns under the walker - the season is a boot pin (env.season refuses). */
  async environment(page) {
    const q = townQuery(TOWNS[0], 'v1');
    const ctx = await boot(page, q);
    for (const hour of [6, 12, 18, 23]) { await ctx.call('env.time', { hour, minutes: 0 }); await sample(ctx, 'environment', q, `hour ${hour}`); }
    for (const name of ['sunny', 'cloudy', 'rain', 'storm', 'snow']) { await ctx.call('env.weather', { name }).catch((e) => fails.push({ scenario: 'environment', url: url(q), invariant: 'env.weather refused', note: `${name}: ${e.message}` })); await sample(ctx, 'environment', q, `weather ${name}`); }
  },
  /** HUD and the windows reachable from the world - opened and closed by the director's own doors. */
  async hud(page) {
    const q = townQuery(TOWNS[0], 'v1');
    const ctx = await boot(page, q);
    for (const name of ['inventory', 'map', 'spellbook', 'character', 'pause']) {
      const r = await ctx.call('ui.window', { name }).catch((e) => ({ error: e.message }));
      if (r.error) fails.push({ scenario: 'hud', url: url(q), invariant: 'window unreachable', note: `${name}: ${r.error}` });
      await ctx.call('ui.close');
      await sample(ctx, 'hud', q, `window ${name}`);
    }
  },
};

const browser = await chromium.launch({ headless: true, args: String(opt('gpu', '1')) === '0'
  ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling']
  : ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const t0 = Date.now();
try {
  for (const [name, run] of Object.entries(SCENARIOS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    log(`scenario ${name}`);
    try { await run(page); } catch (e) { fails.push({ scenario: name, invariant: 'harness error', note: String(e?.message ?? e) }); }
  }
} finally {
  if (!args.includes('--keep')) await browser.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'gameplay-validation.json'), JSON.stringify({ base: BASE, smoke: SMOKE, oceans: OCEANS, ms: Date.now() - t0, fails }, null, 2));
  const md = ['# gameplay validation', `base ${BASE}, smoke ${SMOKE}, oceans ${OCEANS.join('/')}, ${Math.round((Date.now() - t0) / 1000)} s`, '', '| scenario | invariant | note | feet | ground | pixel | url |', '|---|---|---|---|---|---|---|',
    ...fails.map((f) => `| ${f.scenario} | ${f.invariant} | ${f.note ?? ''} | ${JSON.stringify(f.feet ?? null)} | ${f.ground ?? ''} | ${JSON.stringify(f.pixel ?? null)} | ${f.url ?? ''} |`)];
  writeFileSync(join(OUT, 'gameplay-validation.md'), md.join('\n') + '\n');
  log(`${fails.length} failures -> ${join(OUT, 'gameplay-validation.md')}`);
}
process.exitCode = fails.length ? 1 : 0;
