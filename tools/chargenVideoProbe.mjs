// VIDEO-STUDIO (TUO-NATIVE): a self-hosted, ARENA2-free Playwright capture of the REAL enhanced
// chargen wizard, driven by REAL DOM clicks (not ChargenFlow's input() shortcuts) so bugs that only
// show up in the actual UI - layout drift, a box off-centre, a camera falling through the world -
// are on frame, not skipped past. Modeled on chargenPhoneProbe.mjs's self-hosting pattern (its own
// Vite server, no config file, a synthetic ChargenFlow + stand-in TAMRIEL2/TEXT.RSC/career table -
// no ARENA2, no file picker, nothing fetched) with video-studio's (tuo-m0) recordVideo technique
// layered on top. This is the STABLE alternative to driving the live dev server through the desktop
// automation harness, which repeatedly crashed/black-screened once real ARENA2 world-building began
// 
// just needs some more refinement").
//
// WHY THIS, NOT THE tuo-m0 video-studio DIRECTLY: tuo-m0/video-studio is wired to a DIFFERENT fork
// (tuo-m0/build/stage, its own classic-skin __video* hooks in dungeon.js/world.js) and needs real
// ARENA2 data to boot a playable world - the exact instability this probe exists to avoid. TUO's own
// chargen is reachable with ZERO game data (chargenPhoneProbe proves it, and the 3D camera-into-void
// question (bug #4) IS the chargen's own camera, not the open world, so it doesn't need ARENA2
// either - see CHARGEN-CAMERA note below). Porting the tuo-m0 runner would re-import its ARENA2
// dependency for no benefit; this probe reuses TUO's own proven self-hosting instead.
//
// USAGE:
//   node tools/chargenVideoProbe.mjs                     records a full wizard walkthrough, 1280x800
//   OUT=tools/out/chargen.webm node tools/chargenVideoProbe.mjs
//   HEADED=1 node tools/chargenVideoProbe.mjs             headed window instead of headless
//   STOPAT=name node tools/chargenVideoProbe.mjs          record only up through the named stage
//
// Verify a run with FRAMES, not the exit code (tools/video-studio.md's own lesson, confirmed true
// here too): `ffmpeg -ss <t> -i out.webm -frames:v 1 -update 1 frame.png` + vision_analyze, or read
// tools/out/chargenVideoProbe.json for the per-stage DOM measurements this probe takes as it goes
// (box centring, any console error, any `scenario` field the bug needs - extend STAGE_CHECKS below
// rather than re-running by eye every time).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { createServer as netServer } from 'node:net';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const ROOT = process.env.ROOT ?? fileURLToPath(new URL('..', import.meta.url));
const HEADED = !!process.env.HEADED;
const STOPAT = process.env.STOPAT || null;
const VW = Number(process.env.VW || 1280), VH = Number(process.env.VH || 800);   // the window size under test (a player's own: 1438x730)
const OUT = process.env.OUT ?? join(ROOT, 'tools/out/chargenVideoProbe.webm');
const REPORT = join(dirname(OUT), 'chargenVideoProbe.json');
mkdirSync(dirname(OUT), { recursive: true });

const PAGE = '<!doctype html><html lang="en"><head><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width, initial-scale=1">'
  + '<title>chargenVideoProbe</title></head><body></body></html>';

// ── in the page: the SAME synthetic setup chargenPhoneProbe.mjs proved (self-contained - Playwright
// ships this function's source, so nothing here may close over the module) ─────────────────────────
async function setup() {
  const { ChargenFlow } = await import('/src/ui/chargen.js');
  const { mountEnhancedChargen } = await import('/src/ui/enhanced/enhancedChargen.js');
  const { RACE_TEMPLATES } = await import('/src/systems/races.js');
  window.__errors = [];
  addEventListener('error', (e) => window.__errors.push(String(e.message)));
  addEventListener('unhandledrejection', (e) => window.__errors.push(`rejection: ${e.reason}`));
  const CAREER = { hitPointsPerLevel: 8, strength: 40, intelligence: 60, willpower: 72, agility: 48, endurance: 52,
    personality: 55, speed: 48, luck: 57, primarySkills: [0, 1, 2], majorSkills: [3, 4, 5], minorSkills: [6, 7, 8, 9, 10, 11] };
  const NAMES = ['Mage', 'Spellsword', 'Battlemage', 'Sorcerer', 'Healer', 'Nightblade', 'Bard', 'Burglar', 'Rogue',
    'Acrobat', 'Thief', 'Assassin', 'Monk', 'Archer', 'Ranger', 'Barbarian', 'Warrior', 'Knight'];
  const LINES = Array.from({ length: 18 }, (_, i) => (i === 9 ? '' : `A stand-in line ${i + 1} of a description, as long as TEXT.RSC's own.`));
  const W = 320, H = 200, data = new Uint8Array(W * H);
  RACE_TEMPLATES.forEach((r, i) => {
    const x0 = 10 + (i % 4) * 75, y0 = 20 + Math.floor(i / 4) * 85;
    for (let y = y0; y < y0 + 70; y++) for (let x = x0; x < x0 + 65; x++) data[y * W + x] = r.id;
  });
  const f = new ChargenFlow(NAMES.map((name) => ({ name, career: { ...CAREER, name } })), () => 0.5);
  f.describeRace = () => LINES;
  f.describeClass = () => LINES;
  f.bonusPointsRows = () => ['You must distribute all of your bonus points', 'before you continue.'];
  window.__flow = f;   // CHARGEN-VIDEO: live state probe - read f.state/f.name/etc straight off this, no JSON wrap needed
  const host = document.createElement('div');
  host.id = 'enhanced-chargen';
  host.style.cssText = 'position:fixed;inset:0;z-index:14;background:#0e1013;overflow:hidden';
  document.body.append(host);
  const heads = async () => Array.from({ length: 10 }, (_, i) => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = `hsl(${i * 36},45%,45%)`; g.fillRect(8, 8, 112, 112);
    return c;
  });
  window.__view = mountEnhancedChargen(host, { flow: f, picker: { width: W, height: H, data }, loadFaces: heads, onExit: () => { window.__exited = true; } });
  window.__ready = true;
}

// box-centring check for bug #5 ("the name section box... off to the right"): the wizard's own
// `.choose` rule (`enhancedStyle.js`) is `place-content: safe center` on the STAGE, and the stage
// itself sits in `.pane` (the content column RIGHT of the `--side` rail, `.shell` grid `var(--side)
// 1fr`) - so centring must be measured against `.pane`'s own box, not the full window (a `.pane`-wide
// box will always read "off-centre" against the WINDOW's midline once a rail is added, which is not
// the bug - confirmed visually once on 2026-10-26: the namebox sat centred in `.pane`, "off" only by
// this check's first, wrong, window-wide measurement).
function centring() {
  const pane = document.querySelector('#enhanced-chargen .pane') ?? document.querySelector('#enhanced-chargen .stagebody')?.parentElement;
  const stage = document.querySelector('#enhanced-chargen .stagebody, #enhanced-chargen .pane > *');
  if (!stage || !pane) return null;
  const pr = pane.getBoundingClientRect();
  const box = stage.querySelector('.namebox, .choose > *:not(h2):not(.acts)') ?? stage.firstElementChild;
  if (!box) return null;
  const br = box.getBoundingClientRect();
  const paneMid = pr.left + pr.width / 2, boxMid = br.left + br.width / 2;
  // the ancestor chain, box up to the host: every box's left/width, so an off-centre block names the ancestor that is narrower or shifted
  const chain = []; for (let n = box; n && n !== document.body; n = n.parentElement) { const r = n.getBoundingClientRect(); chain.push(`${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).join('.') : ''} L${Math.round(r.left)} W${Math.round(r.width)} mid${Math.round(r.left + r.width / 2)}`); }
  const mid = (sel) => { const e = stage.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.left + r.width / 2); };
  const siblings = { h2Mid: mid('h2'), boxMid2: mid('.namebox'), actsBtnMid: mid('.acts .act') };   // the group's own parts: they must agree with one another, not just with the pane
  return { siblings, paneMid: Math.round(paneMid), boxMid: Math.round(boxMid), offPx: Math.round(boxMid - paneMid), winMid: Math.round(innerWidth / 2), offWindowPx: Math.round(boxMid - innerWidth / 2), boxSelector: box.className, chain };
}

// ── the run ──────────────────────────────────────────────────────
const port = await new Promise((resolve, reject) => {
  const s = netServer();
  s.unref();
  s.on('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => resolve(p)); });
});
const cacheDir = mkdtempSync(join(tmpdir(), 'chargenVideoProbe-'));
const server = await createServer({ root: ROOT, configFile: false, cacheDir, logLevel: 'error', clearScreen: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false } });
await server.listen();
const BASE = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({
  headless: !HEADED,
  args: HEADED ? [] : ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
console.log(`chargenVideoProbe: ${ROOT} on ${BASE} -> ${OUT}`);

const report = { stages: [], errors: [] };
try {
  const context = await browser.newContext({
    viewport: { width: VW, height: VH },
    recordVideo: { dir: dirname(OUT), size: { width: VW, height: VH } },
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(`[console] ${m.text().slice(0, 200)}`); });
  await page.route(`${BASE}/__chargenVideoProbe.html`, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: PAGE }));
  await page.goto(`${BASE}/__chargenVideoProbe.html`, { waitUntil: 'load' });
  await page.evaluate(setup);
  await page.waitForTimeout(200);   // let the first paint settle before the clock starts

  const click = async (text, opts = {}) => {
    const loc = opts.byLabel ? page.getByLabel(text) : page.getByText(text, { exact: opts.exact ?? false });
    const target = opts.nth != null ? loc.nth(opts.nth) : loc.first();
    await target.click({ timeout: opts.timeoutMs ?? 3000, force: !!opts.force });
    await page.waitForTimeout(opts.settleMs ?? 250);
  };
  const stageNow = async () => page.evaluate(() => window.__flow?.state ?? null);
  const record = async (label) => {
    const c = await page.evaluate(centring);
    const state = await stageNow();
    const errs = await page.evaluate(() => window.__errors.splice(0));
    report.stages.push({ label, state, centring: c, errors: [...errs, ...pageErrors.splice(0)] });
    console.log(`[chargenVideoProbe] ${label.padEnd(24)} state=${state ?? '(gone)'} ${c ? `offPx=${c.offPx} offWindowPx=${c.offWindowPx} parts=${JSON.stringify(c.siblings)}` : ''}`);
    if (c && label.startsWith('name stage (at rest)')) { for (const l of c.chain) console.log('    ' + l); await page.screenshot({ path: join(dirname(OUT), `name-stage-${VW}x${VH}.png`) }); }
  };

  await record('boot (race)');
  // RACE: click a province path directly (the real control a player sees, not f.input shortcuts)
  await page.locator('path.prov:not(.inert)').first().click({ force: true });
  await page.waitForTimeout(150);
  // confirm sheet, if the wizard opened one
  const confirmBtn = page.getByText('Play as', { exact: false });
  if (await confirmBtn.count()) await click('Play as', { exact: false });
  await record('after race');
  if (STOPAT === 'race') throw new Error('__stop__');

  // GENDER: real labels, "Man" or "Woman" (bigbtn)
  const manBtn = page.getByText('Man', { exact: true });
  if (await manBtn.count()) { await manBtn.first().click(); await page.waitForTimeout(150); }
  await record('after gender');
  if (STOPAT === 'gender') throw new Error('__stop__');

  // CLASS: classMethodStage first offers a method choice ("Choose from a list" / "Answer questions") -
  // take the list path, then pick the first row, then its confirm ("Play as a <Class>")
  const chooseList = page.getByText('Choose from a list', { exact: false });
  if (await chooseList.count()) { await chooseList.first().click(); await page.waitForTimeout(150); }
  const classRow = page.locator('#enhanced-chargen .row-main, #enhanced-chargen .list button').first();
  if (await classRow.count()) { await classRow.click(); await page.waitForTimeout(150); }
  const readAbout = page.getByText(/^Read about /);
  if (await readAbout.count()) { await readAbout.first().click(); await page.waitForTimeout(150); }
  const playAs = page.getByText(/^Play as a /);
  if (await playAs.count()) await playAs.first().click();
  await page.waitForTimeout(150);
  await record('after class');
  if (STOPAT === 'class') throw new Error('__stop__');

  // BIOGRAPHY: bioMethodStage offers "Answer twelve questions" or "Let it be written for you" - the
  // auto path instantly resolves (`bioMethod: 'generate'`) and MAY skip straight through to `name`
  // without a rep box ever drawing, so gate the "Go on" click on actually seeing the biography state.
  const autoBio = page.getByText('Let it be written for you', { exact: false });
  if (await autoBio.count()) { await autoBio.first().click(); await page.waitForTimeout(150); }
  if ((await stageNow()) === 'biography') {
    for (const label of ['Go on', 'Continue']) {
      const b = page.getByText(label, { exact: true });
      if (await b.count() && (await b.first().isEnabled())) { await b.first().click(); await page.waitForTimeout(150); break; }
    }
  }
  await record('after biography');
  if (STOPAT === 'biography') throw new Error('__stop__');

  // NAME — the stage bug #5 names explicitly. Capture BEFORE typing (layout at rest) and after.
  await record('name stage (at rest)');
  const nameBox = page.locator('#enhanced-chargen input.namebox, #enhanced-chargen input').first();
  if (await nameBox.count()) { await nameBox.click(); await nameBox.fill('Ayla'); }
  await page.waitForTimeout(150);
  await record('name stage (filled)');
  if ((await stageNow()) === 'name') {
    const continueBtn = page.getByText('Continue', { exact: true });
    if (await continueBtn.count() && (await continueBtn.first().isEnabled())) await continueBtn.first().click();
    await page.waitForTimeout(250);
  }
  await record('after name');
  if (STOPAT === 'name') throw new Error('__stop__');

  // FACE — a grid of ten portraits; click the first, then its own primary ("This one")
  if ((await stageNow()) === 'face') {
    const faceCell = page.locator('#enhanced-chargen .facecell, #enhanced-chargen .facegrid button').first();
    if (await faceCell.count()) { await faceCell.click(); await page.waitForTimeout(150); }
    const faceContinue = page.getByText('This one', { exact: true });
    if (await faceContinue.count() && (await faceContinue.first().isEnabled())) await faceContinue.first().click();
    await page.waitForTimeout(250);
  }
  await record('after face');
  if (STOPAT === 'face') throw new Error('__stop__');

  // STATS — round-robin every "+" stepper until the pool drains and Continue enables (the SAME
  // technique chargenPhoneProbe's own AT_LEAST gate assumes a human would use: repeated real clicks,
  // not flow.applyHit shortcuts, so a click-target bug would show here too)
  if ((await stageNow()) === 'stats') {
    for (let round = 0; round < 400; round++) {
      const steppers = page.locator('#enhanced-chargen .step', { hasText: '+' });
      const n = await steppers.count();
      if (!n) break;
      const statContinue = page.getByText('Continue', { exact: true });
      if (await statContinue.count() && (await statContinue.first().isEnabled())) break;
      await steppers.nth(round % n).click({ timeout: 1000 }).catch(() => {});
    }
    await page.waitForTimeout(150);
    const statContinue = page.getByText('Continue', { exact: true });
    if (await statContinue.count() && (await statContinue.first().isEnabled())) { await statContinue.first().click(); await page.waitForTimeout(250); }
  }
  await record('after stats');
  if (STOPAT === 'stats') throw new Error('__stop__');

  // SKILLS — same round-robin technique over this stage's own steppers
  if ((await stageNow()) === 'skills') {
    for (let round = 0; round < 600; round++) {
      const steppers = page.locator('#enhanced-chargen .step', { hasText: '+' });
      const n = await steppers.count();
      if (!n) break;
      const skillContinue = page.getByText('Continue', { exact: true });
      if (await skillContinue.count() && (await skillContinue.first().isEnabled())) break;
      await steppers.nth(round % n).click({ timeout: 1000 }).catch(() => {});
    }
    await page.waitForTimeout(150);
    const skillContinue = page.getByText('Continue', { exact: true });
    if (await skillContinue.count() && (await skillContinue.first().isEnabled())) { await skillContinue.first().click(); await page.waitForTimeout(250); }
  }
  await record('after skills');
  if (STOPAT === 'skills') throw new Error('__stop__');

  // REFLEXES — a row of choices; click the first then Continue
  if ((await stageNow()) === 'reflexes') {
    const reflexBtn = page.locator('#enhanced-chargen .reflexbtn, #enhanced-chargen .bigbtn').first();
    if (await reflexBtn.count()) { await reflexBtn.click(); await page.waitForTimeout(150); }
    const reflexContinue = page.getByText('Continue', { exact: true });
    if (await reflexContinue.count() && (await reflexContinue.first().isEnabled())) await reflexContinue.first().click();
    await page.waitForTimeout(250);
  }
  await record('after reflexes');
  if (STOPAT === 'reflexes') throw new Error('__stop__');

  // REVIEW — the final summary; its own primary ("Begin your life", or "N left to spend" while a
  // pool remains) finishes the wizard. CHARGEN-CAMERA: this is the moment bug #4 "fell off the edge
  // of the map" would show - the wizard calls onExit('done') and the 3D scene takes over, so the LAST
  // few seconds of the capture are the ones to frame-check for that bug.
  if ((await stageNow()) === 'summary') {
    const finish = page.getByText('Begin your life', { exact: true });
    if (await finish.count() && (await finish.first().isEnabled())) { await finish.first().click(); await page.waitForTimeout(400); }
  }
  await record('after review / wizard close');
} catch (e) {
  if (e.message !== '__stop__') { report.errors.push(String(e.stack ?? e.message)); console.error('[chargenVideoProbe]', e); }
} finally {
  // recordVideo only finalizes the file on context.close() - must run before we can rename/report
  for (const context of browser.contexts()) {
    const pages = context.pages();
    await context.close();
    for (const p of pages) {
      try { const v = p.video(); if (v) { const path = await v.path(); console.log(`[chargenVideoProbe] raw video: ${path}`); } } catch { /* no video on this page */ }
    }
  }
  await browser.close();
  await server.close();
  rmSync(cacheDir, { recursive: true, force: true });
}
writeFileSync(REPORT, JSON.stringify(report, null, 2));
console.log(`[chargenVideoProbe] report: ${REPORT}`);
const bad = report.errors.length || report.stages.some((s) => s.errors.length);
process.exit(bad ? 1 : 0);
