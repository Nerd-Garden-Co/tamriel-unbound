// The ride law a staged pack follows: a polyline of legs, a gait's pace, each rider's place in the pack.
// Pure arithmetic the Rust twin replays (crates/tuo-director/src/ride.rs); nothing here reads a host.
// The gait table is restated because the endurance mode is parked import-free.
// A test holds the restated table equal to the tunables' rows so the two cannot drift.

/** km/h per gait = the endurance mode's tunables rows endurance.stats.GAIT_KMH.* (enduranceTunables.js), restated so
 *  the door never imports the parked mode; test/dev/director/ride_mount.test.js pins the two tables equal. */
export const GAIT_KMH = Object.freeze({ walk: 6, trot: 14, amble: 14, canter: 22, gallop: 37.5 });
export const GAITS = Object.freeze(Object.keys(GAIT_KMH));
/** A ridden standin's feet this far over its horse's feet: the seat (world/horseRig.js HORSE_SEAT 1.68) less the
 *  billboard's own leg, so the sprite's hips sit the saddle rather than its boots. */
export const SEAT_LIFT_M = 0.8;
/** The pack's shape when a ride names none: four abreast, 2.5 m between ranks, 1.8 m between files. */
export const FORMATION = Object.freeze({ cols: 4, gapM: 2.5, sideM: 1.8, jitterM: 0.6 });

/** Metres a second at a gait, scaled by the rider's share of it (0..1) or a km/h override. */
export function speedMs(gait, share = 1, kmh = null) {
  const base = kmh ?? GAIT_KMH[GAITS.includes(gait) ? gait : 'walk'];
  return (base / 3.6) * Math.max(0, Math.min(1.5, share));
}

/** The legs' cumulative lengths; a leg is [side, forward]. */
export function legLengths(legs) {
  const out = [0];
  for (let i = 1; i < legs.length; i++) out.push(out[i - 1] + Math.hypot(legs[i][0] - legs[i - 1][0], legs[i][1] - legs[i - 1][1]));
  return out;
}

/** Where `m` metres along the legs falls: the point, the leg's heading (radians, 0 = forward, +x = right), the leg. */
export function pointAlong(legs, m) {
  const cum = legLengths(legs);
  const total = cum[cum.length - 1];
  const at = Math.max(0, Math.min(total, m));
  let i = 1;
  while (i < legs.length - 1 && cum[i] < at) i++;
  const a = legs[i - 1], b = legs[i];
  const len = cum[i] - cum[i - 1] || 1;
  const t = len > 0 ? (at - cum[i - 1]) / len : 0;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  return { p: [a[0] + dx * t, a[1] + dz * t], heading: Math.atan2(dx, dz), leg: i - 1, total, done: m >= total };
}

/** A rider's place: `m` along the legs, then its offset [side, back] laid across and behind the leg's heading. */
export function riderPlace(legs, m, offset = [0, 0]) {
  const at = pointAlong(legs, m - (offset[1] ?? 0));
  const s = Math.sin(at.heading), c = Math.cos(at.heading);
  return { p: [at.p[0] + c * offset[0], at.p[1] - s * offset[0]], heading: at.heading, done: at.done, leg: at.leg };
}

const lcg = (seed) => { let a = (seed >>> 0) || 1; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; };

/** `n` places in a pack: ranks of `cols`, `gapM` apart, files `sideM` apart about the centre line, a seeded jitter
 *  so a line never reads as a grid - the same seed, the same pack. Answers [[side, back], ...]. */
export function formation(n, { cols = FORMATION.cols, gapM = FORMATION.gapM, sideM = FORMATION.sideM, jitterM = FORMATION.jitterM, seed = 1 } = {}) {
  const rnd = lcg(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    const rank = Math.floor(i / cols), file = i % cols;
    const side = (file - (cols - 1) / 2) * sideM + (rnd() - 0.5) * jitterM;
    const back = rank * gapM + (rnd() - 0.5) * jitterM;
    out.push([Math.round(side * 1000) / 1000, Math.round(back * 1000) / 1000]);
  }
  return out;
}

/** A ride's state at birth. */
export function newRide({ legs, gait = 'gallop', share = 1, kmh = null, offset = [0, 0], startM = 0, loop = false }) {
  return { legs: legs.map((l) => [l[0], l[1]]), gait, share, kmh, offset: [offset[0] ?? 0, offset[1] ?? 0], m: startM, loop, done: false };
}

/** One frame of a ride: `dtS` of the gait's pace along the legs; a looped ride wraps, the rest hold at the finish. */
export function rideStep(r, dtS) {
  const total = legLengths(r.legs).at(-1);
  let m = r.m + speedMs(r.gait, r.share, r.kmh) * Math.max(0, dtS);
  if (r.loop && total > 0) m %= total;
  const done = !r.loop && m >= total;
  return { ...r, m: done ? total : m, done };
}

/** The ride's rider this frame: its [side, forward] place and heading. */
export const ridePose = (r) => riderPlace(r.legs, r.m, r.offset);

/** A [side, forward] point in the boot origin's frame -> scene metres (camera.js's relPoint, on the ground plane). */
export function toScene(origin, p, y = origin.pos[1]) {
  const s = Math.sin(origin.yaw), c = Math.cos(origin.yaw);
  return [origin.pos[0] + c * p[0] + s * p[1], y, origin.pos[2] - s * p[0] + c * p[1]];
}
