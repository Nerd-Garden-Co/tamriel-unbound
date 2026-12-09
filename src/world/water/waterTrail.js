// @ts-check
// THE TRAIL FIELD - foam that persists and drifts. The ripple field (waterRipples.js) answers a
// body's push as a wave; this field keeps the FOAM a hull, a splash or a sinking leaves on the sea for a quarter of a
// minute: a byte of density a cell on a square round the eye that slides with it, decays at a fixed rate, drifts a
// little down the wind, and sleeps at zero. Read by the water shader as a foam density (review/PROGRAM-2026-11-23/
// OCEAN-DESIGN.md 3d); the naval host and the stir stamp it (waterStamps below).

/** The field's side, in cells. */
export const TRAIL_CELLS = 128;
/** The field's side, in world units (a cell is two units). */
export const TRAIL_SPAN = 256;
/** The decay's fixed rate, steps a second. */
export const TRAIL_HZ = 10;
/** A wash's life, seconds (density falls by e over it). */
export const TRAIL_LIFE = 14;
/** The drift down the wind, cells a second at a full wind. */
export const TRAIL_DRIFT = 0.15;
/** Rain beats foam down: the decay this much faster under it. */
export const TRAIL_RAIN_DECAY = 1.6;
/** A hull's wash: the lane's width (units), the speed (units a second) at which it lays a full lane, its density. */
export const LANE_HULL_WIDTH = 2.6;
export const LANE_SPEED_REF = 2.0;
export const LANE_HULL_K = 0.9;
/** A swimmer's thin lane. */
export const LANE_SWIM_WIDTH = 0.8;
export const LANE_SWIM_K = 0.35;

/**
 * @typedef {{ origin: number[], packed: number[], bytes: Uint8Array, recenter: (x: number, z: number) => boolean,
 *   lane: (x0: number, z0: number, x1: number, z1: number, width: number, strength: number) => void,
 *   ring: (x: number, z: number, r: number, strength: number) => void, blob: (x: number, z: number, r: number, strength: number) => void,
 *   step: (dt: number, windDir?: ArrayLike<number> | null, wind?: number, rain?: number) => number,
 *   densityAt: (x: number, z: number) => number, version: () => number, asleep: () => boolean }} TrailField
 */
/** @returns {TrailField} */
export function createTrail({ cells = TRAIL_CELLS, span = TRAIL_SPAN, hz = TRAIL_HZ, life = TRAIL_LIFE, drift = TRAIL_DRIFT } = {}) {
  const n = cells * cells, cell = span / cells;
  const cur = new Float32Array(n), scratch = new Float32Array(n);
  const bytes = new Uint8Array(n);
  const origin = [0, 0], packed = [0, 0];
  let acc = 0, version = 0, live = false, driftX = 0, driftZ = 0;
  const idx = (cx, cz) => cz * cells + cx;

  function slide(dx, dz) {
    scratch.fill(0);
    for (let z = 0; z < cells; z++) {
      const sz = z + dz;
      if (sz < 0 || sz >= cells) continue;
      for (let x = 0; x < cells; x++) {
        const sx = x + dx;
        if (sx >= 0 && sx < cells) scratch[idx(x, z)] = cur[idx(sx, sz)];
      }
    }
    cur.set(scratch);
  }
  function recenter(x, z) {
    const ox = Math.floor(x / cell - cells / 2) * cell, oz = Math.floor(z / cell - cells / 2) * cell;
    const dx = Math.round((ox - origin[0]) / cell), dz = Math.round((oz - origin[1]) / cell);
    if (!dx && !dz) return false;
    origin[0] = ox; origin[1] = oz;
    if (!live) return true;
    if (Math.abs(dx) >= cells || Math.abs(dz) >= cells) { cur.fill(0); return true; }
    slide(dx, dz);
    return true;
  }
  const add = (i, v) => { const s = cur[i] + v; cur[i] = s > 1 ? 1 : s; live = true; };
  /** A capsule of foam between two points - a hull's wash from where it was to where it is, continuous at any frame rate. */
  function lane(x0, z0, x1, z1, width, strength) {
    const hw = Math.max(cell * 0.5, width * 0.5);
    const minX = Math.min(x0, x1) - hw, maxX = Math.max(x0, x1) + hw, minZ = Math.min(z0, z1) - hw, maxZ = Math.max(z0, z1) + hw;
    const cx0 = Math.max(0, Math.floor((minX - origin[0]) / cell)), cx1 = Math.min(cells - 1, Math.floor((maxX - origin[0]) / cell));
    const cz0 = Math.max(0, Math.floor((minZ - origin[1]) / cell)), cz1 = Math.min(cells - 1, Math.floor((maxZ - origin[1]) / cell));
    const ex = x1 - x0, ez = z1 - z0, ll = ex * ex + ez * ez;
    for (let cz = cz0; cz <= cz1; cz++) {
      const pz = origin[1] + (cz + 0.5) * cell;
      for (let cx = cx0; cx <= cx1; cx++) {
        const px = origin[0] + (cx + 0.5) * cell;
        let t = ll > 1e-9 ? ((px - x0) * ex + (pz - z0) * ez) / ll : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - (x0 + ex * t), dz = pz - (z0 + ez * t);
        const d = Math.sqrt(dx * dx + dz * dz) / hw;
        if (d >= 1) continue;
        add(idx(cx, cz), strength * (1 - d * d));
      }
    }
  }
  /** A ring of foam - a splash's aftermath, a band a cell wide at radius `r`. */
  function ring(x, z, r, strength) {
    const band = Math.max(cell, r * 0.35);
    const rc = Math.ceil((r + band) / cell);
    const cx = Math.floor((x - origin[0]) / cell), cz = Math.floor((z - origin[1]) / cell);
    for (let j = -rc; j <= rc; j++) {
      for (let i = -rc; i <= rc; i++) {
        const gx = cx + i, gz = cz + j;
        if (gx < 0 || gz < 0 || gx >= cells || gz >= cells) continue;
        const px = origin[0] + (gx + 0.5) * cell, pz = origin[1] + (gz + 0.5) * cell;
        const d = Math.abs(Math.hypot(px - x, pz - z) - r) / band;
        if (d >= 1) continue;
        add(idx(gx, gz), strength * (1 - d));
      }
    }
  }
  /** A disc of foam - a churn, a bow's crescent. */
  function blob(x, z, r, strength) {
    const rr = Math.max(cell, r), rc = Math.ceil(rr / cell);
    const cx = Math.floor((x - origin[0]) / cell), cz = Math.floor((z - origin[1]) / cell);
    for (let j = -rc; j <= rc; j++) {
      for (let i = -rc; i <= rc; i++) {
        const gx = cx + i, gz = cz + j;
        if (gx < 0 || gz < 0 || gx >= cells || gz >= cells) continue;
        const px = origin[0] + (gx + 0.5) * cell, pz = origin[1] + (gz + 0.5) * cell;
        const d = Math.hypot(px - x, pz - z) / rr;
        if (d >= 1) continue;
        add(idx(gx, gz), strength * 0.5 * (1 + Math.cos(Math.PI * d)));
      }
    }
  }
  /** Advance by `dt` seconds at the fixed rate: the decay, the drift down the wind; the steps taken. */
  function step(dt, windDir = null, wind = 0, rain = 0) {
    acc = Math.min(acc + Math.max(0, dt), 4 / hz);
    let k = 0;
    const decay = Math.exp(-(1 / hz) / (life / (rain > 0.5 ? TRAIL_RAIN_DECAY : 1)));
    while (acc >= 1 / hz) {
      acc -= 1 / hz;
      if (!live) continue;
      let peak = 0;
      for (let i = 0; i < n; i++) { const v = cur[i] * decay; cur[i] = v; if (v > peak) peak = v; }
      if (windDir && wind > 0) {
        driftX += windDir[0] * wind * drift / hz; driftZ += windDir[1] * wind * drift / hz;
        const sx = Math.trunc(driftX), sz = Math.trunc(driftZ);
        if (sx || sz) { slide(-sx, -sz); driftX -= sx; driftZ -= sz; }
      }
      k++;
      if (peak < 1 / 255) { live = false; cur.fill(0); }
    }
    if (k) {
      for (let i = 0; i < n; i++) bytes[i] = Math.round(cur[i] * 255);
      packed[0] = origin[0]; packed[1] = origin[1];
      version++;
    }
    return k;
  }
  function densityAt(x, z) {
    const cx = Math.floor((x - origin[0]) / cell), cz = Math.floor((z - origin[1]) / cell);
    return cx < 0 || cz < 0 || cx >= cells || cz >= cells ? 0 : cur[idx(cx, cz)];
  }
  return { origin, packed, bytes, recenter, lane, ring, blob, step, densityAt, version: () => version, asleep: () => !live };
}

/**
 * The one seam the sea fight's effects reach the water through without a host dep: the frame's stir registers its fields,
 * the naval host stamps by kind (OCEAN-DESIGN 3i). Null target = no water to stamp, no throw.
 * @type {{ target: null | { trail: TrailField | null, ripples: { disturb: (x: number, z: number, s: number, r?: number) => void } | null, wake?: (x: number, z: number, yaw: number, speed: number) => void },
 *   stamp: (kind: string, x: number, z: number, a?: number, b?: number, c?: number, d?: number) => boolean }}
 */
export const waterStamps = {
  target: null,
  stamp(kind, x, z, a = 0, b = 0, c = 0, d = 0) {
    const t = waterStamps.target;
    if (!t) return false;
    const trail = t.trail, rip = t.ripples;
    if (kind === 'splash') { const big = a > 0.5; trail?.ring(x, z, big ? 4 : 2.5, 0.8); rip?.disturb(x, z, big ? 0.6 : 0.35, 1.5); }
    else if (kind === 'hit') rip?.disturb(x, z, 0.25, 1.0);
    else if (kind === 'blast') { trail?.ring(x, z, 8, 1); trail?.blob(x, z, 3, 0.6); rip?.disturb(x, z, 1.2, 2.5); }
    else if (kind === 'founder') { const beam = a || 6, k = b; trail?.blob(x, z, beam * (0.6 + 0.8 * k), 0.5 + k); rip?.disturb(x, z, 0.8, beam * 0.5); }
    else if (kind === 'sunk') trail?.ring(x, z, 1.5 * (a || 6), 1);
    else if (kind === 'lane') trail?.lane(x, z, a, b, c || LANE_HULL_WIDTH, d || 1);
    else if (kind === 'ring') trail?.ring(x, z, a || 2, b || 0.8);
    else if (kind === 'blob') trail?.blob(x, z, a || 2, b || 0.8);
    else if (kind === 'wake') t.wake?.(x, z, a, b);   // a hull the stir never sees (the sea's ships): its Kelvin arms queued for the frame
    else if (kind === 'bow') rip?.disturb(x, z, a || 0.1, 0.7);   // and its bow's dimple
    else return false;
    return true;
  },
};
