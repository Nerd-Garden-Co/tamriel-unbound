// @ts-check
// THE PERF READOUT - `?perf`. A frame's GPU time from
// beginFrame to the resolve (EXT_disjoint_timer_query_webgl2, where the
// browser has it - Chrome does, Safari and Firefox mostly do not, and then
// the line carries the counts alone) and the lane's counts, one console
// line every PERF_EVERY world frames. This session cannot see Nerd-Garden-Co's GPU;
// this is how Nerd-Garden-Co can, and how a quality setting could be tuned against
// numbers instead of guesses. A leaf: no renderer, no lane.
//
// VC6d (Nerd-Garden-Co: "overall enhancing performance on the outside
// due to all our new additions"): `?perf=zones` breaks that one number
// into the PASSES that make it. A frame's total is the only thing the
// meter could say, and "14 ms" does not tell anyone which of the year's
// additions to go after - the shadow cascades, the cloud march, the
// grass, the air pass. The extension allows exactly ONE elapsed-time
// query open at a time, so the zones cannot nest and cannot overlap;
// they TILE instead. `mark(name)` closes whatever span is open and
// opens the next, `stop()` closes the last, and because every span is
// end-to-end with its neighbour the zones add up to the frame. Nothing
// is guessed and nothing is double-counted.
//
// The meter is kept per GL context (`meterFor`) so a pass that is not
// the renderer's - the sky and its cloud march run from scenes/shared.js
// - can mark its own span without the renderer being threaded to it.

export const PERF_EVERY = 120;

/** The door: `?perf` anywhere in the query. */
export function perfOn(search = globalThis.location?.search ?? '') {
  try { return /[?&]perf\b/.test(search); } catch { return false; }
}

/** VC6d: `?perf=zones` - the same door, per pass instead of per frame. */
export function perfZones(search = globalThis.location?.search ?? '') {
  try { return /[?&]perf=zones\b/.test(search); } catch { return false; }
}

/**
 * PERF-CPU : `?perf=cpu` - the same tiling, on the MAIN
 * THREAD's clock instead of the GPU's.
 *
 * Nerd-Garden-Co's readout, online: 51 fps, frame 19.7 ms, SCRIPT 23.3 ms, 1365
 * draws. A frame whose script outruns its frame time is CPU-bound, and
 * every instrument the port had measured the GPU: `?perf` times the
 * frame with EXT_disjoint_timer_query_webgl2 and `?perf=zones` breaks
 * that number into passes. Neither can see a millisecond of JavaScript.
 * So "the more people that are online, the worse fps becomes" could be
 * measured in this session only by reading the code and guessing which
 * half of the work was which - which is exactly the trap VC6d's own
 * lesson names ("14 ms does not tell anyone which of the year's
 * additions to go after").
 *
 * The zones are the same zones and the same `mark(name)` call sites;
 * only the clock changes. No extension is needed, so this arm answers
 * on every browser, including the ones the GPU timer refuses.
 */
export function perfCpu(search = globalThis.location?.search ?? '') {
  try { return /[?&]perf=cpu\b/.test(search); } catch { return false; }
}

/** `?perf=cpu&perf=frames` keeps each frame's own phase totals and reports the spikes (default off). */
export function perfFrames(search = globalThis.location?.search ?? '') {
  try { return /[?&]perf=frames\b/.test(search); } catch { return false; }
}

/** a spike frame as one line - the total and its heaviest phases. */
export function perfSpikeLine(spike) {
  const top = spike.phases.slice(0, 5).map(([n, ms]) => `${n} ${ms.toFixed(2)}`).join(' | ');
  return `[perf] spike ${spike.total.toFixed(2)}ms (median ${spike.median.toFixed(2)}ms) | ${top}`;
}

/** One line from the accumulated GPU samples and this frame's counts. */
export function perfLine(gpuMs, counts) {
  const gpu = gpuMs == null ? 'gpu n/a' : `gpu ${gpuMs.toFixed(2)}ms`;
  const c = counts || {};
  const parts = [gpu, `draws ${c.draws ?? 0}`];
  if (c.shadows) parts.push(`sun ${c.shadows.cascadesDrawn ?? 0}c/${c.shadows.sunDraws ?? 0}d`, `lanterns ${c.shadows.casters ?? 0}k/${c.shadows.facesDrawn ?? 0}f/${c.shadows.pointDraws ?? 0}d`, `culled ${c.shadows.culled ?? 0}`, `records ${c.shadows.records ?? 0}`);
  if (c.air) parts.push(`emit ${c.air.emitDraws ?? 0}`, `glares ${c.air.glares ?? 0}`, `shafts ${c.air.shafts ? 1 : 0}`);
  return `[perf] ${parts.join(' | ')}`;
}

/**
 * `clock` names whose milliseconds these are, because a reader handed a line of numbers has no other way to tell a
 * GPU zone from a CPU one.
 */
export function perfZoneLine(zones, counts, clock = 'gpu') {
  const rows = [...zones.entries()].filter(([, ms]) => ms != null).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return perfLine(null, counts);
  const total = rows.reduce((a, [, ms]) => a + ms, 0);
  const parts = [`${clock} ${total.toFixed(2)}ms`, ...rows.map(([n, ms]) => `${n} ${ms.toFixed(2)}`), `draws ${counts?.draws ?? 0}`];
  return `[perf] ${parts.join(' | ')}`;
}

export class PerfMeter {
  /** @param {WebGL2RenderingContext} gl */
  /** @param {WebGL2RenderingContext} gl
   *  @param {boolean} zones VC6d: tile the frame into passes
   *  @param {boolean} cpu PERF-CPU: tile it on the MAIN THREAD's clock
   *    instead of the GPU's. The same zones, the same `mark` call sites,
   *    a different clock - and no extension, so it answers everywhere. */
  constructor(gl, zones = false, cpu = false) {
    this.gl = gl;
    this.ext = gl.getExtension?.('EXT_disjoint_timer_query_webgl2') ?? null;
    // the CPU arm needs no extension and does not share the
    // GPU arm's one-query-at-a-time rule, so it stands on its own.
    this.cpu = !!cpu;
    this.cpuZones = new Map();     // name -> ms accumulated this window
    this.cpuOpen = null;           // [name, startedAt]
    this.cpuFrames = 0;
    // this frame's own spans, and the ring of recent frames the spikes are judged against.
    this.frameLog = !!(cpu && perfFrames());
    this.thisFrame = new Map();
    this.recent = [];
    this.spikes = [];
    this._now = () => (globalThis.performance?.now?.() ?? Date.now());
    this.queries = [];
    this.active = null;
    this.samples = [];
    this.frames = 0;
    // The zone mode: the frame's own clock stands down, because the extension will not have two elapsed-time queries
    // open at once and the zones are what tile the frame in its place.
    this.zones = !!zones;
    this.zoneQueries = [];      // [name, query], in the order they were opened
    this.zoneSamples = new Map();
    this.openZone = null;
  }
  begin() {
    // The CPU arm reports from `frame()` before the GPU branch, so a GPU clock left running would push a sample every
    // frame into a list nothing drains. The two clocks do not run together; `?perf=cpu` is the CPU's alone.
    if (this.cpu) return;
    if (!this.ext || this.active || this.zones) return;
    const q = this.gl.createQuery();
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.active = q;
  }
  end() {
    if (!this.active) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.queries.push(this.active);
    this.active = null;
    this.poll();
  }
  /**
   * Close the span that is open and open `name`'s. The spans tile, each beginning where the last ended, so their sum
   * is the frame and no GPU time is counted twice or lost between them.
   */
  mark(name) {
    if (this.cpu) this._cpuMark(name);
    if (!this.ext || !this.zones) return;
    this._closeZone();
    const q = this.gl.createQuery();
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.openZone = [name, q];
  }
  /** VC6d, DRAW PATH: close the last span of the frame. */
  stop() { if (this.cpu) this._cpuClose(); this._closeZone(); }
  /** (Nerd-Garden-Co's readout: `hud 7.09 | ... | world 0.06`):
   *  close the CPU span at the END OF THE SCRIPT FRAME, and open nothing.
   *
   *  A CPU span closes at the next mark, and the next mark after the
   *  frame's last one was the NEXT frame's first - so the last span of
   *  every frame swallowed `requestAnimationFrame`'s wait: the vsync
   *  idle, the compositor, the GPU's back-pressure. The host's last
   *  span is `hud`, and Nerd-Garden-Co's readout showed it at 5 to 11 ms of a 12
   *  to 19 ms total that summed, frame after frame, to 60 Hz's 16.7 -
   *  because the total WAS the frame period. The HUD's own work is a
   *  fraction of a millisecond of that. The host calls this where its
   *  script frame ends, so the idle belongs to no span and the total is
   *  the script's; the FPS counter carries frame time beside it, and
   *  the difference between the two is the headroom. */
  stopCpu() { if (this.cpu) this._cpuClose(); }
  /** a mark on the CPU clock ALONE.
   *
   *  The GPU arm can only tile the DRAW path - a span there is a pair of
   *  GL queries, and there is nothing to query around a simulation
   *  phase that issues no GL at all. But a script-bound frame is mostly
   *  simulation, so the CPU arm has to reach where the GPU arm cannot,
   *  and the hosts mark their phases with this. It leaves `openZone`
   *  and the query stack untouched, so `?perf` and `?perf=zones` read
   *  exactly what they read before this existed.
   */
  markCpu(name) { if (this.cpu) this._cpuMark(name); }
  /** milliseconds spent OUTSIDE the frame's spans, on its
   *  thread - the stream build's slices, which run in their own animation
   *  frame callback after the script frame closed and so fell in no span
   *  at all. Added to `name`'s bucket; the open span is left alone. */
  addCpu(name, ms) {
    if (!this.cpu || !(ms > 0)) return;
    this.cpuZones.set(name, (this.cpuZones.get(name) ?? 0) + ms);
    if (this.frameLog) this.thisFrame.set(name, (this.thisFrame.get(name) ?? 0) + ms);
  }
  /**
   * The spans tile exactly as the GPU's do, so their sum is the marked part of the frame with nothing double-counted,
   * and the same `mark()` call sites serve both.
   */
  _cpuMark(name) {
    this._cpuClose();
    this.cpuOpen = [name, this._now()];
  }
  _cpuClose() {
    if (!this.cpuOpen) return;
    const [name, at] = this.cpuOpen;
    this.cpuOpen = null;
    const ms = this._now() - at;
    this.cpuZones.set(name, (this.cpuZones.get(name) ?? 0) + ms);
    if (this.frameLog) this.thisFrame.set(name, (this.thisFrame.get(name) ?? 0) + ms);
  }
  /** compare the frame just closed with the median of the last 120; a frame over 2x it (and over 8 ms) is a
   *  spike, kept with its phases heaviest first. The ring and the spike list are bounded, so a long session does not grow. */
  _judgeFrame() {
    let total = 0;
    for (const ms of this.thisFrame.values()) total += ms;
    if (this.recent.length >= 30) {
      const sorted = [...this.recent].sort((x, y) => x - y);
      const median = sorted[sorted.length >> 1];
      if (total > median * 2 && total > 8) {
        const phases = [...this.thisFrame.entries()].sort((x, y) => y[1] - x[1]);
        this.spikes.push({ total, median, phases });
        if (this.spikes.length > 64) this.spikes.shift();
      }
    }
    this.recent.push(total);
    if (this.recent.length > 120) this.recent.shift();
    this.thisFrame.clear();
  }
  /** the spikes since the last call, as lines (the host prints them); empties the list. */
  takeSpikeLines() {
    const lines = this.spikes.map(perfSpikeLine);
    this.spikes.length = 0;
    return lines;
  }
  _closeZone() {
    if (!this.openZone) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.zoneQueries.push(this.openZone);
    this.openZone = null;
  }
  /** Collect the results that are in; a disjoint interval is dropped. */
  poll() {
    const gl = this.gl;
    while (this.queries.length) {
      const q = this.queries[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const disjoint = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
      const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
      this.queries.shift();
      gl.deleteQuery(q);
      if (!disjoint) this.samples.push(ns / 1e6);
    }
    while (this.zoneQueries.length) {
      const [name, q] = this.zoneQueries[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const disjoint = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
      const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
      this.zoneQueries.shift();
      gl.deleteQuery(q);
      if (disjoint) continue;
      const bucket = this.zoneSamples.get(name);
      if (bucket) bucket.push(ns / 1e6);
      else this.zoneSamples.set(name, [ns / 1e6]);
    }
  }
  /** Once every PERF_EVERY frames: the mean of the samples since, as a line; null between. */
  frame(counts) {
    this.frames++;
    // a frame that ended with a span still open would leak it
    // into the next one, and the sum would stop being the frame.
    if (this.cpu) {
      this._cpuClose();
      if (this.frameLog) this._judgeFrame();
      this.cpuFrames++;
      if (this.frames % PERF_EVERY === 0) {
        const means = new Map();
        for (const [name, ms] of this.cpuZones) means.set(name, ms / Math.max(1, this.cpuFrames));
        this.cpuZones.clear(); this.cpuFrames = 0;
        return perfZoneLine(means, counts, 'cpu');
      }
      return null;
    }
    if (this.zones) this.poll();   // VC6d: no end() to poll from - the zones are closed by mark/stop
    if (this.frames % PERF_EVERY !== 0) return null;
    if (this.zones) {
      // The mean per frame, not per sample: a zone marked twice in a frame (the world draws either side of the sky)
      // must read as the time that frame spent in it, or it would look half as heavy.
      const means = new Map();
      for (const [name, list] of this.zoneSamples) {
        means.set(name, list.length ? list.reduce((a, b) => a + b, 0) / PERF_EVERY : null);
        list.length = 0;
      }
      return this.ext ? perfZoneLine(means, counts) : perfLine(null, counts);
    }
    const mean = this.samples.length ? this.samples.reduce((a, b) => a + b, 0) / this.samples.length : null;
    this.samples.length = 0;
    return perfLine(this.ext ? mean : null, counts);
  }
}

// One meter per context: a pass drawing from elsewhere (the sky and cloud march) finds it by the GL it already holds.
// A WeakMap, so a dropped context takes its meter with it.
const METERS = new WeakMap();
/** Register `meter` as the one for `gl` (the renderer, at boot). */
export function setMeter(gl, meter) { if (meter) METERS.set(gl, meter); return meter; }
/** The meter for `gl`, or null where `?perf` is not on. */
export function meterFor(gl) { return METERS.get(gl) ?? null; }
