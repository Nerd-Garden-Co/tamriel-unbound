// VIDEO-STUDIO (TUO-NATIVE, REAL ARENA2): records a REAL character-creation session on the ACTUAL
// enhanced/redesign skin (the default skin now - no &classic) against the player's real ARENA2 data,
// all the way through the chargen hand-off into the starting dungeon, with a captured WEBM the whole
// way. Built to catch bugs that only exist with real game data and the real 3D hand-off - the camera
// falling through the world at the chargen->dungeon seam (bug #4, "fell off the edge of the map"),
// and the second-load state leak (bug #6, "entire map loaded in it was just getting to the new
// character screen") - neither of which the ARENA2-free tools/chargenVideoProbe.mjs can see, since it
// never mounts a 3D world at all.
//
// Infrastructure is tools/firstHourProbe.mjs's own proven pattern (real ARENA2, real Playwright,
// chargen through the dungeon hand-off, already battle-tested) with two changes: (1) the boot URL
// drops `&classic` so the probe exercises the SAME enhanced/redesign skin a real player sees by
// default (firstHourProbe tests the OLD classic skin explicitly); (2) `recordVideo` + the video-
// studio's GPU args (d3d11, not SwiftShader) so a human reviewer gets an actual captured clip of the
// handoff moment, not just a still screenshot - a falling-through-the-floor bug reads as motion, not
// a single frame.
//
// WHY THIS, NOT THE DESKTOP AUTOMATION BROWSER: the desktop harness crashed/black-screened three
// times in one session the moment real ARENA2 world-building started . This tool uses
// the SAME technique tools/firstHourProbe.mjs already runs cleanly in this repo's own CI/dev loop -
// a disposable Playwright/Chromium process, not a long-lived interactive browser session 
// : "it just needs some more refinement" - this is that refinement: the stable tool, pointed at
// the real question, instead of the harness that kept falling over).
//
// Usage:
//   ARENA2_PATH="E:/GOG Galaxy/Daggerfall/arena2" node tools/chargenRealBootProbe.mjs
//   OUT=tools/out/chargen-real.webm node tools/chargenRealBootProbe.mjs
//   HEADED=1 node tools/chargenRealBootProbe.mjs     headed window - slower GPU path but watchable live
//
// Verify with FRAMES (ffmpeg -ss T -frames:v 1 out.png + vision_analyze), not the exit code - the
// same lesson video-studio's own guide and firstHourProbe both learned the hard way.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

process.env.ARENA2_PATH ??= 'E:/GOG Galaxy/Daggerfall/arena2';
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const HEADED = !!process.env.HEADED;
// GPU-D3D12: real hardware acceleration via WSL2's Mesa D3D12 Gallium driver, confirmed working
// 2026-10-26 inside tools/gpu-probe's container (renderer: "D3D12 (NVIDIA GeForce RTX 4070 Ti)").
// Only meaningful when run through tools/gpu-probe/run-gpu-probe.sh, which supplies the
// /usr/lib/wsl bind mount + /dev/dxg device + GALLIUM_DRIVER env this flag alone cannot provide -
// setting GPU=1 outside that container just fails to find a D3D12 adapter and falls back silently.
const GPU = !!process.env.GPU;
const OUT = process.env.OUT ?? 'tools/out/chargenRealBootProbe.webm';
mkdirSync(dirname(OUT), { recursive: true });

const PORT = 5223;   // distinct from firstHourProbe's 5222, so both can run side by side
const server = await createServer({
  root: process.cwd(),
  server: { port: PORT, strictPort: true, hmr: false, watch: null },
});
await server.listen();

const browser = await chromium.launch({
  headless: !HEADED,
  args: HEADED
    ? ['--autoplay-policy=no-user-gesture-required']
    : GPU
    // GPU-D3D12: the one combination confirmed to yield a real ANGLE/D3D12 context in
    // tools/gpu-probe's container, not SwiftShader - see run-gpu-probe.sh for the required
    // mounts/env this flag depends on.
    ? ['--use-gl=angle', '--use-angle=gl-egl', '--disable-gpu-sandbox', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
    // SWIFTSHADER, not d3d11: confirmed 2026-10-26 that d3d11 headless produced BLACK frames on both
    // page.screenshot() and recordVideo for this page (mode/state reads succeeded - the game ran, it
    // just never painted a visible frame to either capture path) - the exact opposite of video-
    // studio's own finding for ITS page. tools/firstHourProbe.mjs already uses swiftshader for this
    // page and is proven; d3d11 is video-studio's own choice for ITS different boot path and does not
    // transfer. If a future GPU/driver update makes d3d11 paint again, re-verify with a screenshot
    // before switching back - never trust mode()/state() alone as proof of a visible frame.
    : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: dirname(OUT), size: { width: 1280, height: 800 } },
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
page.on('console', (m) => { if (m.type() === 'error' && !/CURSOR\.IMG|status of 404/.test(m.text())) errors.push(`[console] ${m.text()}`); });

const rows = [];
const check = (label, ok, detail = '') => {
  rows.push({ label, ok: !!ok, detail: String(detail) });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` - ${detail}` : ''}`);
  return !!ok;
};

const frame = () => page.evaluate(() => window.__frame ?? 0);
const waitFrames = async (n, cap = 90000) => {
  const f0 = await frame();
  const t0 = Date.now();
  for (;;) {
    if (await frame() >= f0 + n) return true;
    if (Date.now() - t0 > cap) return false;
    await page.waitForTimeout(120);
  }
};
const until = async (fn, cap = 90000) => {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > cap) return null;
    await page.waitForTimeout(250);
  }
};
const key = async (k, n = 2) => { await page.keyboard.press(k); await waitFrames(n); };
const J = async (expr, arg) => JSON.parse(await page.evaluate(expr, arg) ?? 'null');
const st = () => page.evaluate(() => window.__chargenFlow?.()?.state ?? null);
const mode = () => page.evaluate(() => (window.__mode ? window.__mode() : null));
const overlayKind = () => page.evaluate(() => (window.__overlayKind ? window.__overlayKind() : null));
// recordVideo captures the COMPOSITOR, and a WebGL canvas without preserveDrawingBuffer can read back
// black there even while the real page looks fine - page.screenshot() reads the canvas's own backing
// store directly and is the trustworthy evidence when the two disagree 
// the first run's recordVideo clip was black throughout despite `mode exterior` and real chargen state
// reads succeeding - screenshots are the ground truth here, the video is supplementary motion only).
const SHOTS = 'tools/out/chargenRealBootProbe-shots';
mkdirSync(SHOTS, { recursive: true });
const shot = async (name) => {
  try { await page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 120000 }); }
  catch (e) { console.log(`  [note] screenshot ${name} timed out (${e.name}) - continuing`); }
};
// TUTORIAL-POPUPS: real ARENA2 play fires `TutorialBox` pages at nearly every step ("HUNGER AND
// COLD", etc.) - src/ui/tutorialPopup.js. Each one eats clicks/keys for its own INPUT_GRACE_MS
// (400ms) and then needs a FRESH press (one the window's own capture listener saw AFTER that grace)
// to close - a click fired blind into the grace window is swallowed and never reaches the real
// wizard underneath, which is exactly why the first two real-ARENA2 runs stalled right after RACE.
// Clear every one in a loop (there can be more than one queued) before trusting any wizard click.
const dismissTutorials = async (maxRounds = 24) => {
  let clearStreak = 0;
  for (let i = 0; i < maxRounds; i++) {
    const seen = await page.locator('.notice-hint').count();
    if (!seen) {
      clearStreak++;
      if (clearStreak >= 3) return;              // three consecutive clear reads - a REAL playthrough
      await page.waitForTimeout(300);             // can queue several different tutorials in a row
      continue;
    }
    clearStreak = 0;
    await page.waitForTimeout(500);                 // clear INPUT_GRACE_MS with a FRESH wait, not a queued one
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
  }
};

try {
  console.log(`[chargenRealBootProbe] ARENA2_PATH=${process.env.ARENA2_PATH}, ${HEADED ? 'headed' : GPU ? 'headless GPU d3d12' : 'headless swiftshader'}, -> ${OUT}`);
  // TUTORIAL-POPUPS OFF: a real first playthrough fires one TutorialBox per newly-touched system
  // (survival, combat, etc.) and each one eats a beat of input on its own INPUT_GRACE_MS - the exact
  // thing bugs #4/#5/#6 are NOT about. Written straight into the pref store's OWN localStorage key
  // (systems/uiPrefs.js STORAGE_KEY = 'dagger.ui.v1', tutorialPopups - systems/tutorials.js
  // TUTORIAL_POPUPS_PREF) via addInitScript, so it is there before loadPrefs() ever runs - the probe's
  // clicks then land on the WIZARD every time, not on whichever tutorial box happened to be mid-flight.
  // Real players keep tutorials ON by default; this is a probe-only localStorage seed, never a changed
  // default.
  await context.addInitScript(() => {
    try { localStorage.setItem('dagger.ui.v1', JSON.stringify({ tutorialPopups: false })); } catch { /* no localStorage in this context */ }
  });
  // TUO-REDESIGN: no &classic - this boots the SAME enhanced/redesign skin a real player gets by
  // default now (isRedesign() is permanent; firstHourProbe tests the opt-out classic skin on purpose).
  await page.goto(`http://localhost:${PORT}/play/?world&shot&novideo&play`);
  const booted = await until(() => mode(), 420000);
  check('the game boots (enhanced/redesign skin)', !!booted, booted ? `mode ${booted}` : 'the host never came up');

  let chargenOk = false;
  if (booted) {
    const flow = await until(async () => (await st()) === 'race', 60000);
    chargenOk = check('a new game opens on the RACE screen', !!flow, await st());
    await shot('01-race');
  }
  // TUO-REDESIGN: the enhanced wizard is CLICK-driven, not the classic skin's Enter-key sequence
  // (confirmed against tools/chargenVideoProbe.mjs's synthetic run) - province map, "Man"/"Woman"
  // buttons, "Choose from a list", row clicks, "Read about"/"Play as a <Class>", etc. Real ARENA2
  // confirm buttons render UPPERCASE ("PLAY AS BRETON") while the synthetic probe's own copy is
  // sentence case - Playwright's getByText is CASE-SENSITIVE even with exact:false, so every match
  // here is a case-insensitive regex, never a literal string 
  // after RACE silently no-opped against the real data because 'Play as' never matched 'PLAY AS
  // BRETON').
  const esc = (s) => s.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
  const withTimeout = async (promise, ms = 8000, label = 'operation') => {
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms));
    return Promise.race([promise, timeout]);
  };
  const click = async (text, opts = {}) => {
    await dismissTutorials();
    const re = opts.exact === true ? new RegExp(`^${esc(text)}$`, 'i') : new RegExp(esc(text), 'i');
    const loc = page.getByText(re);
    const target = opts.nth != null ? loc.nth(opts.nth) : loc.first();
    try {
      const n = await target.count();
      if (!n) { console.log(`  [click] no match for /${re.source}/i`); return false; }
    } catch (e) {
      console.log(`  [click] count for /${re.source}/i failed: ${e.message.split('\n')[0]}`);
      return false;
    }
    // Playwright's locator.click() can THROW even after a successful click: its own post-dispatch
    // stability/visibility re-check runs against a DOM the click itself may have just mutated (a
    // state transition removing the clicked element), which under swiftshader's slow paint reads as
    // a false-negative timeout 
    // followed by a DOM dump already sitting on the NEXT stage). A raw dispatchEvent sidesteps
    // Playwright's own re-check entirely and is the trustworthy signal here.
    let clicked = false;
    try {
      clicked = await target.evaluate((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return false;
        el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        el.click();
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        el.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
        return true;
      });
    } catch (e) {
      console.log(`  [click] /${re.source}/i dispatch failed: ${e.message.split('\n')[0]}`);
      clicked = false;
    }
    await waitFrames(opts.waitFrames ?? 4);
    await dismissTutorials();
    return clicked;
  };
  if (chargenOk) {
    // RACE: a province path on the map, then its confirm sheet ("Play as" / primary act)
    await dismissTutorials();
    await page.locator('path.prov:not(.inert)').first().click({ force: true }).catch(() => {});
    await waitFrames(4);
    await dismissTutorials();
    await click('Play as', { exact: false });
    await shot('02-after-race');
    // GENDER
    const genderClicked = await click('Man', { exact: true });
    if (!genderClicked || (await st()) !== 'classMethod') {
      const bigbtns = await page.locator('.bigbtn').allTextContents();
      console.log(`  [debug] gender stage=${await st()} .bigbtn texts: ${JSON.stringify(bigbtns)}`);
    }
    await shot('03-after-gender');
    // CLASS: classMethod ("Choose from a list") may be skipped if a stray Enter (from tutorial
    // dismissal) already picked it - branch on the REAL state instead of assuming a fixed sequence.
    if ((await st()) === 'classMethod') await click('Choose from a list', { exact: false });
    if ((await st()) === 'class') {
      await dismissTutorials();
      await page.locator('#enhanced-chargen .row-main, #enhanced-chargen .list button').first().click().catch(() => {});
      await waitFrames(4);
      await dismissTutorials();
      await click('Read about', { exact: false });
      await click('Play as a', { exact: false });
    }
    check('a class is chosen', (await st()) === 'bioMethod', await st());
    await shot('04-after-class');
    // BIOGRAPHY: auto-generate, then its rep box ("Go on") if one draws - same branch-on-state guard.
    // CHARGEN-STATE: repBoxPane (the generated rep summary, "Word gets around") renders WHILE
    // flow.state is STILL 'bioMethod' - it is bioMethod's own sub-view, not a separate state; only
    // flow.input('confirm') (its "Go on" button) advances to 'name'. So "Go on" must be tried under
    // the SAME 'bioMethod' branch, not gated on a 'biography' state that this flow never reaches.
    if ((await st()) === 'bioMethod') {
      await click('Let it be written for you', { exact: false });
      await click('Go on', { exact: true });
      const stAfter = await st();
      console.log(`  [debug] bio flow done, state after=${stAfter}`);
      if (stAfter === 'bioMethod') {
        const hostHtml = await page.evaluate(() => document.getElementById('enhanced-chargen')?.innerHTML ?? '(no host)');
        writeFileSync('tools/out/bioMethod-debug.html', hostHtml);
        console.log(`  [debug] #enhanced-chargen innerHTML saved: tools/out/bioMethod-debug.html (${hostHtml.length} chars)`);
      }
    }
    if ((await st()) === 'biography') await click('Go on');
    check('the biography is written', (await st()) === 'name', await st());
    await shot('05-name-at-rest');
    // NAME
    await dismissTutorials();
    const nameBox = page.locator('#enhanced-chargen input.namebox, #enhanced-chargen input').first();
    if (await nameBox.count()) { await nameBox.click(); await nameBox.fill('Tester'); }
    await waitFrames(2);
    await shot('05b-name-filled');
    if ((await st()) === 'name') await click('Continue');
    await waitFrames(4);
    // FACE
    await dismissTutorials();
    if ((await st()) === 'face') {
      await page.locator('#enhanced-chargen .facecell, #enhanced-chargen .facegrid button').first().click().catch(() => {});
      await waitFrames(4);
      await dismissTutorials();
      await click('This one');
    }
    await shot('06-after-face');
    // STATS / SKILLS: click "more" steppers (aria-label="more", enhancedChargen.js stepper()) until
    // the pool reads empty - read flow.statPool/skillPool straight off window.__chargenFlow() rather
    // than polling the Continue button's disabled state, which lagged a full paint behind the real
    // pool under swiftshader and could spin the loop long after the pool was actually spent. A raw
    // dispatchEvent click (see the `click()` helper's own note) avoids Playwright's own false-negative
    // timeouts on a target whose row re-renders on every press.
    const pool = (key) => page.evaluate((k) => {
      const f = window.__chargenFlow?.();
      if (!f) return null;
      if (k === 'skillPool') return Object.values(f.pools ?? {}).reduce((n, v) => n + v, 0);
      return f[k] ?? null;
    }, key);
    const spendPool = async (key, capMs = 30000) => {
      const t0 = Date.now();
      let last = await pool(key);
      let rounds = 0;
      while (Date.now() - t0 < capMs) {
        rounds++;
        const left = await pool(key);
        console.log(`  [spendPool] ${key} round ${rounds}: left=${left}`);
        if (left === 0) return true;
        if (left == null) return false;
        const steppers = page.locator('#enhanced-chargen button[aria-label="more"]');
        const n = await steppers.count();
        console.log(`  [spendPool] ${key} steppers found: ${n}`);
        if (!n) return false;
        // round-robin every stepper once per full pass, not just the first - some rows cap out before
        // others and a fixed index would hammer a maxed-out row forever. A single page.evaluate() over
        // all steppers in one CDP round-trip is used instead of locator.evaluate() per button - under
        // swiftshader's single-threaded render loop the main thread can be busy long enough that a
        // per-element locator resolution (its own CDP round trip) times out even though the elements
        // are genuinely there 
        // timed out at 2000ms).
        await page.evaluate(() => {
          document.querySelectorAll('#enhanced-chargen button[aria-label="more"]').forEach((b) => b.click());
        }).catch((e) => console.log(`  [spendPool] ${key} batch click failed: ${e.message.split('\n')[0]}`));
        const now = await pool(key);
        if (now === last) { console.log(`  [spendPool] ${key} stuck at ${now} - stopping`); return false; }
        last = now;
      }
      console.log(`  [spendPool] ${key} hit the ${capMs}ms cap at ${last}`);
      return false;
    };
    // STATS
    await dismissTutorials();
    if ((await st()) === 'stats') {
      const drained = await spendPool('statPool');
      console.log(`  [debug] stats pool drained=${drained}, pool=${await pool('statPool')}, state=${await st()}`);
      const clicked = await click('Continue', { timeoutMs: 5000 });
      console.log(`  [debug] stats Continue clicked=${clicked}, state after=${await st()}`);
    }
    await shot('07-after-stats');
    // SKILLS: same technique
    await dismissTutorials();
    if ((await st()) === 'skills') {
      const drained = await spendPool('skillPool');
      console.log(`  [debug] skills pool drained=${drained}, pool=${await pool('skillPool')}, state=${await st()}`);
      const clicked = await click('Continue', { timeoutMs: 5000 });
      console.log(`  [debug] skills Continue clicked=${clicked}, state after=${await st()}`);
    }
    await shot('08-after-skills');
    // REFLEXES
    await dismissTutorials();
    if ((await st()) === 'reflexes') {
      await page.locator('#enhanced-chargen .reflexbtn, #enhanced-chargen .bigbtn').first().click().catch(() => {});
      await waitFrames(2);
      await dismissTutorials();
      await click('Continue');
    }
    check('the review screen is reached', (await st()) === 'summary', await st());
    await shot('09-review');
    // CHARGEN-CAMERA: the moment bug #4 would show - "Begin your life" tears down the wizard and
    // hands off to the 3D scene's own camera/motor. Keep recording THROUGH it, not up to it.
    if ((await st()) === 'summary') await click('Begin your life');
    await waitFrames(6);
  }
  const bornState = await st();
  check('chargen finished (no wizard state left)', bornState == null || bornState === 'done', `state after close: ${bornState}`);
  await shot('10-first-frame-after-chargen');

  // LEVELING-METHOD PICKER: a SEPARATE post-chargen dialog (src/ui/levelingChoice.js,
  // "HOW WILL YOU GROW?") that is not part of chargenFlow's own state machine - st() correctly
  // reads null/done here even while this dialog still blocks the hand-off to real gameplay
  // 
  // freefall or a stuck transition). Press "1" (its own documented shortcut, "Click one - up/down
  // and Enter - 1 or 2") to pick CLASSIC and let the real hand-off proceed.
  if (/HOW WILL YOU GROW/i.test((await page.locator('body').innerText().catch(() => '')) || '')) {
    console.log('  [debug] leveling-method picker shown - choosing CLASSIC (key "1")');
    await page.keyboard.press('1').catch(() => {});
    await waitFrames(6);
  }

  // ── THE HAND-OFF: this is bug #4's whole window. Record several seconds of real-time motion -
  // not one screenshot - and read the player's own position/velocity each second so a fall reads as
  // a trend (y dropping every sample), not a guess from one frame.
  const player = () => J(() => (window.__player ? JSON.stringify({ pos: window.__player.pos, mode: window.__mode?.() }) : 'null'));
  const trail = [];
  for (let i = 0; i < 8; i++) {
    await waitFrames(20);
    const p = await player();
    if (p) trail.push(p);
    await shot(`11-handoff-t${i}`);
    console.log(`[chargenRealBootProbe] t+${i}: mode=${p?.mode} pos=${p?.pos ? p.pos.map((n) => n.toFixed(1)).join(',') : 'none'}`);
  }
  const ys = trail.map((p) => p?.pos?.[1]).filter((n) => Number.isFinite(n));
  const stillFalling = ys.length >= 3 && ys.every((y, i) => i === 0 || y < ys[i - 1] - 0.05);
  check('the player is not in freefall after chargen (bug #4)', !stillFalling,
    ys.length ? `y trail: ${ys.map((n) => n.toFixed(1)).join(' -> ')}` : 'no position samples');
  const landedMode = trail.at(-1)?.mode;
  check('the player landed in a real scene (dungeon/exterior), not stuck mid-transition', !!landedMode && landedMode !== 'chargen',
    `mode ${landedMode}`);

  const stray = await overlayKind();
  if (stray) {
    // CONSTRUCTOR-NAME CURIOSITY : a prior real GPU run read overlay constructor name
    // "Object" here - every real showOverlay() caller in townTalk.js passes a proper class instance
    // (ActionTextBox/TalkWindow/ChoiceWindow/TutorialBox), so a plain {} reaching this slot would be
    // unexpected. Dump its own keys/toString so the NEXT run can say what it actually is instead of
    // guessing from source - do not re-run the guessing game, read this dump.
    const detail = await page.evaluate(() => {
      const w = window.__topWindow ? window.__topWindow() : null;
      if (!w) return null;
      return { ctor: w.constructor?.name ?? null, keys: Object.keys(w), str: String(w).slice(0, 200) };
    }).catch((e) => ({ evalError: e.message }));
    console.log(`  [debug] overlay detail: ${JSON.stringify(detail)}`);
  }
  check('no stray keybound window from the typed name/stats (reused firstHourProbe guard)',
    !/Automap|CharSheet|Inventory|Spellbook|Rest|Journal|Notebook|Pause|TravelMap/i.test(stray ?? ''), `overlay: ${stray ?? 'none'}`);

  const failed = rows.filter((r) => !r.ok).length;
  console.log(`\n[chargenRealBootProbe] ${failed === 0 ? 'ALL OK' : `${failed} FAILED`} of ${rows.length} checks`);
  if (errors.length) console.log(`[chargenRealBootProbe] page errors: ${errors.slice(0, 10).join(' | ')}`);
  process.exitCode = failed || errors.length ? 1 : 0;
} finally {
  const withDeadline = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
  const pages = context.pages();
  await withDeadline(context.close(), 8000).catch(() => {});
  for (const p of pages) {
    try {
      const v = p.video();
      if (v) { const path = await v.path(); renameSync(path, OUT); console.log(`[chargenRealBootProbe] video: ${OUT}`); }
    } catch (e) { console.log(`[chargenRealBootProbe] no video for this page: ${e.message}`); }
  }
  // HANG-GUARD: browser.close()/server.close() themselves can hang on this swiftshader/chokidar
  // combo 
  // outer timeout - the hang is INSIDE these two calls, not after them, so the earlier bare
  // process.exit() placed after both awaits never ran). All real work and the video are already on
  // disk at this point, so race each cleanup call against its own short timeout and force-exit
  // unconditionally afterward rather than trust either call to resolve.
  await withDeadline(browser.close(), 8000).catch(() => {});
  await withDeadline(server.close(), 8000).catch(() => {});
  console.log('[chargenRealBootProbe] cleanup done, exiting');
  process.exit(process.exitCode ?? 0);
}
