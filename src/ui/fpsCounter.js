// FPS1 - THE FPS COUNTER (a player via Nerd-Garden-Co: "we need an
// ingame fps counter"; the same report said "the outside still has
// optimization issues", and a number is the first thing that work
// needs). A DOM overlay over the canvas, driven by its own
// requestAnimationFrame so it measures the browser's frame cadence and
// not any one host's loop - every host, every skin, the menu too.
//
// FPS-SIMPLE (Nerd-Garden-Co: "just the FPS number and not the entire
// console like it is now... allow perf console when wanted for dev use
// or finetuning PCs to play well but standard should by just clean
// fps"): TWO LEVELS, ONE SWITCH EACH. `enabled` is the counter itself -
// a bare "60 fps", the ordinary player's row (Settings > Interface).
// `detailed` is a SECOND, independent switch (`showFpsDetail` pref, or
// ?fpsdebug) that turns the same element into the full console below -
// mean/worst frame, the script line, the GPU name, the canvas size -
// for a dev session or a player tuning their settings against a
// reported stutter. Detailed implies nothing about enabled or the
// reverse; a report screenshot wants both on.
//
// What the console adds, once a second: the frames the last second
// held, the mean frame in milliseconds, and the WORST frame of that
// second - a steady 60 with a 90 ms worst is the stutter a mean hides.
// PERF1 adds the SCRIPT line under it (systems/frameClock.js, stamped
// by the hosts): the main thread's share of the frame, so a slow frame
// can be read as the GPU's or ours.
//
// PERF-SCALE (two players via Nerd-Garden-Co: "fps issues in the
// exterior but fine in the interior ... GPU is NVIDIA GeForce RTX 4060
// Ti", "me too ... I got a RX6600"): TWO MORE LINES, so one screenshot of
// the counter answers the two questions such a report opens with -
// WHICH GPU the browser draws on (the renderer reads it once at
// creation, Renderer.gpuName; a laptop on its integrated chip or a
// software rasterizer shows here) and HOW MANY PIXELS the world costs
// (the world image, the canvas, devicePixelRatio and the render scale,
// Renderer.frameInfo). Read once a second and only while the overlay
// shows; __fpsStats adds them when a probe asks, so hidden they cost
// nothing (`sizeLine` is the pure half).
//
// The pure half (`fpsStats`) is executed by test/ui/enhanced/mwarms_fps.test.js;
// the DOM half runs against the same stub document AUDIT 62 built.

import { frameCpu } from '../systems/frameClock.js';   // PERF1: the hosts' script time
import { frameCapSkip } from '../systems/frameCap.js';   // FPS-CAP1: the frames the cap held back are not counted

const PERIOD_MS = 1000;

/**
 * The second's numbers from its frame stamps.
 * @param {number[]} stamps frame times in ms, ascending, the second's own
 * @returns {{fps:number, meanMs:number, worstMs:number}}
 */
export function fpsStats(stamps) {
  const n = stamps.length;
  if (n < 2) return { fps: n, meanMs: 0, worstMs: 0 };
  let worst = 0;
  for (let i = 1; i < n; i++) worst = Math.max(worst, stamps[i] - stamps[i - 1]);
  const span = stamps[n - 1] - stamps[0];
  return { fps: Math.round(((n - 1) * 1000) / span), meanMs: span / (n - 1), worstMs: worst };
}

/**
 * PERF-SCALE: the size line - the world image, the canvas, the page's
 * devicePixelRatio and the scale ("retro" when Retro Picture Mode draws
 * the world instead). Null without an answer.
 * @param {{world?: number[], canvas?: number[], dpr?: number, scale?: number, retro?: boolean}|null} i
 */
export function sizeLine(i) {
  if (!i || !i.world || !i.canvas) return null;
  const dpr = Math.round((Number(i.dpr) || 1) * 100) / 100;
  return `world ${i.world[0]}x${i.world[1]}  canvas ${i.canvas[0]}x${i.canvas[1]}  dpr ${dpr}  scale ${i.retro ? 'retro' : `${Math.round((i.scale ?? 1) * 100)}%`}`;
}

/**
 * SCRIPT-SPLIT (two players via Nerd-Garden-Co: "script 107.5 ms" of a
 * 104.3 ms frame on a GTX 1650, "script 203.6 ms" of 201.6 on an RTX 4090
 * Laptop - outdoors, every frame, both ANGLE Direct3D11): THE SCRIPT LINE'S
 * THREE PARTS, so one screenshot says whose milliseconds they are. The
 * script time is measured from the rAF's stamp, and Chrome stamps a frame
 * at the display's beat - so a main thread busy with anything else first
 * (the browser's own work for the last frame, a message, a timer, a
 * collection) is in it before the game's frame has run a line. `in frame`
 * is the game's own callback (a stall inside a GL call included), `before`
 * the time between the stamp and that callback, `stream` the world build's
 * slices lent to the frame (PERF-EXT24). Pure; null with no clock.
 * @param {{inFrameMs?: number, beforeMs?: number, streamMs?: number}|null} cpu
 */
export function scriptSplitLine(cpu) {
  if (!cpu || !Number.isFinite(cpu.inFrameMs)) return '';
  return `\nin frame ${cpu.inFrameMs.toFixed(1)}  before ${cpu.beforeMs.toFixed(1)}  stream ${cpu.streamMs.toFixed(1)}`;
}

/**
 * FPS-SIMPLE: the overlay's full text for one second's numbers - the bare "N fps" when `full` is false (the
 * ordinary player's row), every diagnostic line below it when `full` is true (dev use, or a player tuning their
 * settings against a reported stutter). Pure, so the DOM half (mountFpsCounter) and a future probe share one rule
 * for what "detailed" means.
 * @param {boolean} full
 * @param {{fps:number, meanMs:number, worstMs:number}} stats
 * @param {ReturnType<typeof frameCpu>} cpu
 * @param {{gpu?:string, world?:number[], canvas?:number[], dpr?:number, scale?:number, retro?:boolean}|null} info
 * @param {{draws:number, binds:number}|null} counts
 */
export function fpsOverlayText(full, { fps, meanMs, worstMs }, cpu, info, counts) {
  if (!full) return `${fps} fps`;
  const gpuLine = counts ? `\ndraws ${Math.round(counts.draws)}  binds ${Math.round(counts.binds)}` : '';
  const size = sizeLine(info);
  return `${fps} fps\n${meanMs.toFixed(1)} ms  worst ${worstMs.toFixed(0)}`
    + (cpu ? `\nscript ${cpu.meanMs.toFixed(1)} ms  worst ${cpu.worstMs.toFixed(0)}` : '') + scriptSplitLine(cpu) + gpuLine
    + (info ? `\ngpu ${info.gpu ?? 'unknown'}` : '') + (size ? `\n${size}` : '');
}

/**
 * Mount the overlay. Returns { el, tick(now), dispose() }; the tick is
 * public so a test can drive it without a frame loop.
 * @param {{enabled: () => boolean, detailed?: () => boolean, raf?: (fn) => number, stats?: () => any, info?: () => any}} opts
 * `info` (PERF-SCALE): the renderer's frameInfo - { gpu, world, canvas, dpr, scale, retro }.
 * `detailed` (FPS-SIMPLE): a second, independent switch - the full console instead of the bare number. Defaults
 * to always off, so a caller that never offers the row (a test, an old build) keeps the clean behaviour.
 */
export function mountFpsCounter({ enabled = () => true, detailed = () => false, raf = (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null), stats = null, info = null } = {}) {
  const el = document.createElement('div');
  el.id = 'fps-counter';
  // FPS-SIMPLE: the box fits whichever mode is live - a one-line number never wraps; the console (`white-space:
  // pre-wrap`) needs the old AUDIT BRANCH-0925 PS-A4 width cap back, a long GPU name line wrapping inside it rather
  // than running off a phone's edge. Both rules sit in the sheet below; the element only toggles the ONE class.
  el.style.cssText = 'position:fixed;top:calc(8px + env(safe-area-inset-top, 0px));right:calc(8px + env(safe-area-inset-right, 0px));z-index:9;padding:4px 8px;border-radius:8px;'
    + 'box-sizing:border-box;'
    + 'font:600 13px/1.3 ui-monospace,Menlo,Consolas,monospace;-webkit-font-smoothing:antialiased;letter-spacing:normal;color:#e9e4d9;background:rgba(14,16,19,.65);pointer-events:none;'
    + '-webkit-user-select:none;user-select:none;white-space:nowrap;text-align:right;display:none';
  el.style.display = 'none';   // set on the property too: the cssText above is a string to a stub document
  el.style.whiteSpace = 'nowrap'; el.style.overflowWrap = 'normal'; el.style.maxWidth = 'none';   // FPS-SIMPLE: same reason - the plain box's own rules, explicit for a stub
  document.body.appendChild(el);
  let stamps = [];
  let shown = false;
  let full = false;   // FPS-SIMPLE: the last tick's detailed() - toggling it flips the box's own wrap rule
  let sumDraws = 0, sumBinds = 0, samples = 0;   // PERF3: the renderer's per-frame counts (beginFrame zeroes them), summed over the second
  let last = null;   // PERF9: the last second's numbers, for the probe
  // PERF-SCALE: the GPU and the frame's size ride the probe's read, asked for when it asks - never on a hidden tick
  const described = () => { const i = info?.(); return i ? { gpu: i.gpu ?? null, world: i.world ?? null, canvas: i.canvas ?? null, dpr: i.dpr ?? null, scale: i.scale ?? null, retro: !!i.retro } : null; };
  if (typeof globalThis.window !== 'undefined' && globalThis.window) globalThis.window.__fpsStats = () => (last && info ? { ...last, ...described() } : last);
  let handle = 0;
  let live = true;
  function tick(now) {
    // FPS-CAP1: a callback the Frame Rate Cap held back drew nothing, so it is not a frame. The host asked the same
    // question with the same stamp (one decision per stamp, systems/frameCap.js), so this counts what the game drew.
    if (frameCapSkip(now)) { if (live && raf) handle = raf(tick); return; }
    stamps.push(now);
    const st = stats?.();   // PERF3: one complete frame's counts, whichever side of the host's callback this tick fell
    if (st) { sumDraws += st.draws; sumBinds += st.texBinds; samples++; }
    const on = !!enabled();
    if (on !== shown) { shown = on; el.style.display = on ? 'block' : 'none'; }
    if (now - stamps[0] >= PERIOD_MS) {
      {   // PERF9: computed every second whether or not the overlay shows; written only while it does
        const s = fpsStats(stamps);
        const cpu = frameCpu();   // PERF1: null until a host has stamped a frame (the menu has none)
        const wantFull = !!detailed();   // FPS-SIMPLE: read every second, like `on` - a Settings change lands at once
        const i = on && wantFull ? info?.() : null;   // PERF-SCALE: the GPU and the size, detailed and shown alone
        const counts = wantFull && samples ? { draws: sumDraws / samples, binds: sumBinds / samples } : null;
        if (wantFull !== full) { full = wantFull; el.style.whiteSpace = full ? 'pre-wrap' : 'nowrap'; el.style.overflowWrap = full ? 'anywhere' : 'normal'; el.style.maxWidth = full ? 'calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))' : 'none'; }
        if (on) el.textContent = fpsOverlayText(full, s, cpu, i, counts);
        // PERF9: the same numbers for a probe (tools/perfProbe.mjs) - the
        // last second's, as an object, whether or not the overlay shows.
        last = { fps: s.fps, meanMs: s.meanMs, worstMs: s.worstMs, scriptMs: cpu?.meanMs ?? null, scriptWorstMs: cpu?.worstMs ?? null, draws: samples ? sumDraws / samples : null, binds: samples ? sumBinds / samples : null,
          scriptInFrameMs: cpu?.inFrameMs ?? null, scriptBeforeMs: cpu?.beforeMs ?? null, scriptStreamMs: cpu?.streamMs ?? null };   // SCRIPT-SPLIT
      }
      stamps = [now];
      sumDraws = 0; sumBinds = 0; samples = 0;   // PERF3
    }
    if (live && raf) handle = raf(tick);
  }
  if (raf) handle = raf(tick);
  return {
    el,
    tick,
    dispose() { live = false; if (handle && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(handle); el.remove(); },
  };
}
