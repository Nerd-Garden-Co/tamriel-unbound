// @ts-check
// Eight DOM faces have no close of their own for a host that simply stops drawing them, so each is released by a watchdog.
// Timed in milliseconds, a slow frame read as stopped, so the face was torn down and rebuilt on every frame.
//
// The draws have stopped when an animation frame has come and gone WITHOUT one - so this counts the frames. A small
// ticker of its own (requestAnimationFrame, running only while a face is armed) advances a count; a draw marks it.

export const DRAW_STALL_MS = 3000;
/** Ticks past the draw's mark that prove a frame went by undrawn (see the header: the ticker's order in the frame). */
export const DRAW_FRAMES_UNDRAWN = 2;

let ticks = 0;
let armed = 0;
let running = false;
let raf = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : null);
let wall = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const defaultSchedule = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : null);
const defaultCancel = (t) => { if (t != null && typeof clearTimeout === 'function') clearTimeout(t); };

function tick() {
  ticks++;
  if (armed > 0 && raf(tick) != null) return;
  running = false;
}
function startTicking() {
  if (running) return;
  running = raf(tick) != null;
}

/**
 * Arm the watchdog of a draw made now: `release()` runs once the owner has STOPPED drawing - an animation frame came
 * and went without it (DRAW_FRAMES_UNDRAWN ticks past this draw), or no frame at all for DRAW_STALL_MS. A frame
 * slower than `ms` is not a stop: the check re-arms. Every draw disarms the last handle before it arms its own
 * (disarmDraw). `schedule`/`cancel` are the owner's timer seams (a suite's hand-turned clock).
 * @param {number} ms
 * @param {() => void} release
 * @param {{ schedule?: (fn: () => void, ms: number) => any, cancel?: (t: any) => void }} [seams]
 */
export function armDrawWatchdog(ms, release, { schedule = defaultSchedule, cancel = defaultCancel } = {}) {
  const h = { t: null, cancel, live: true, mark: ticks, at: wall() };
  armed++;
  startTicking();
  const check = () => {
    h.t = null;
    if (!h.live) return;
    if (ticks - h.mark >= DRAW_FRAMES_UNDRAWN || wall() - h.at >= DRAW_STALL_MS) {
      disarmDraw(h);
      release();
      return;
    }
    h.t = schedule(check, ms);
  };
  h.t = schedule(check, ms);
  return h;
}

/** Cancel a draw's watchdog (the next draw's, or the face's own close). Safe on null and twice. */
export function disarmDraw(h) {
  if (!h || !h.live) return;
  h.live = false;
  armed--;
  if (h.t != null) { h.cancel(h.t); h.t = null; }
}

/** Tests only: the frame source and the wall clock. `raf: null` stops the ticker (a suite advances frames with
 *  _frameForTests). Answers the live counts.
 *  @param {{ raf?: ((fn: () => void) => any) | null, wall?: (() => number) | null }} [seams] */
export function _setDrawWatchdogForTests({ raf: r, wall: w } = {}) {
  if (r !== undefined) { raf = r ?? (() => null); running = false; }
  if (w !== undefined) wall = w ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  return { ticks, armed };
}
/** Tests only: one animation frame, as the ticker counts one. */
export function _frameForTests(n = 1) { ticks += n; }
