// @ts-check
// A frame loop that stopped (a hidden tab, a stalled page) sends no pose, and the partition drops a session socket that
// hears no input for 30 s and stands the row again at its join place. The session's last pose goes again, standing, once
// no input has gone for GO_IDLE_INPUT_MS. Its clock runs in a worker: a page hidden for five minutes wakes its own
// timers once a minute (intensive wake-up throttling), and a dedicated worker's timer is not held back that way.

export const GO_IDLE_INPUT_MS = 10_000;   // the partition drops a session socket that hears no input for 30 s and stands the row again at its join place; a hidden tab draws no frame, so a still input goes after this long without one
export const GO_IDLE_CHECK_MS = 5_000;   // a hidden page still runs a timer (about once a second, once a minute after five minutes hidden); the frames it hears are never held back
/** @param {() => void} fn  @param {number} ms */
export const goEvery = (fn, ms) => { const h = setInterval(fn, ms); /** @type {any} */ (h)?.unref?.(); return () => clearInterval(h); };   // never what keeps a node process alive

/** The still input's clock: a worker's beat, or the page's own timer (goEvery) where no worker starts - none in this
 *  environment (node), a constructor that throws, a worker that errors - so the fallback is today's timer, never none.
 *  @param {() => void} fn  @param {number} ms  @param {(fn: () => void, ms: number) => () => void} [pageEvery] */
export function keepEvery(fn, ms, pageEvery = goEvery) {
  /** @type {Worker | null} */ let worker = null;
  /** @type {null | (() => void)} */ let stopPage = null;
  let live = true;
  const onPage = () => { if (live && !stopPage) stopPage = pageEvery(fn, ms); };
  if (typeof Worker === 'function') {
    try {
      const w = new Worker(new URL('./goKeepaliveWorker.js', import.meta.url), { type: 'module' });
      worker = w;
      w.onmessage = () => { if (live && worker === w) fn(); };
      w.onerror = () => { if (worker !== w) return; w.terminate(); worker = null; onPage(); };
      w.postMessage(ms);
    } catch (e) { worker = null; console.warn('[go] the still input runs on the page timer:', e); }
  }
  if (!worker) onPage();
  return () => { live = false; worker?.terminate(); worker = null; const stop = stopPage; stopPage = null; stop?.(); };
}

/** One GoSession's still input: armed at each socket's hello, stopped by a leave and by a close (a reconnect never
 *  leaves, so the close is what ends the beat of the socket that died). */
export class GoKeepalive {
  /** @param {any} s the session  @param {(fn: () => void, ms: number) => () => void} [every] */
  constructor(s, every = keepEvery) { this.s = s; this.every = every; /** @type {null | (() => void)} */ this._stop = null; }
  tick() {
    const s = this.s;
    if (!s.goReady || !s._pose || s._now() - Math.max(s._goLastInputAt, s._goHelloAt) < GO_IDLE_INPUT_MS) return;
    s.sendPose({ ...s._pose, mv: 0 });
  }
  arm() { this.stop(); this._stop = this.every(() => this.tick(), GO_IDLE_CHECK_MS); }
  stop() { const stop = this._stop; this._stop = null; stop?.(); }
}
