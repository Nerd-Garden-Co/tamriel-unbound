#!/usr/bin/env node
// TRAILER-B: the ride law (src/dev/director/rideLaw.js) dumped as the pin the Rust twin replays
// (crates/tuo-director/tests/trailerb_ride_pins.rs over tests/pins/trailerb_ride.json): the gait table, points along
// three polylines, riders' places, packs by seed, rides stepped on a fixed clock, scene points off an origin.
//   node tools/trailer/dumpRidePins.mjs > <the Rust checkout>/crates/tuo-director/tests/pins/trailerb_ride.json
import { GAIT_KMH, speedMs, pointAlong, riderPlace, formation, newRide, rideStep, ridePose, toScene, legLengths } from '../../src/dev/director/rideLaw.js';

const r = (v) => Math.round(v * 1e6) / 1e6;
const rp = (p) => p.map(r);
const legsets = { straight: [[0, 0], [0, 100]], bend: [[0, 0], [0, 100], [50, 100]], wander: [[-3, 0], [2, 40], [-6, 90], [10, 150], [10, 151]] };
const out = { gaitKmh: GAIT_KMH, speeds: [], points: [], places: [], packs: [], rides: [], scene: [] };
for (const g of ['walk', 'trot', 'amble', 'canter', 'gallop', 'nonsense']) for (const share of [0, 0.5, 1, 1.5, 2]) out.speeds.push({ gait: g, share, kmh: null, ms: r(speedMs(g, share)) });
out.speeds.push({ gait: 'trot', share: 1, kmh: 18, ms: r(speedMs('trot', 1, 18)) });
for (const [name, legs] of Object.entries(legsets)) {
  out.points.push({ legs: name, lengths: rp(legLengths(legs)) });
  for (const m of [-5, 0, 10, 40, 99.9, 100, 120, 150, 151, 999]) { const a = pointAlong(legs, m); out.points.push({ legs: name, m, p: rp(a.p), heading: r(a.heading), leg: a.leg, done: a.done }); }
  for (const [m, off] of [[40, [2, 10]], [0, [-1.5, 0]], [120, [0, 5]], [150, [3, -2]]]) { const a = riderPlace(legs, m, off); out.places.push({ legs: name, m, offset: off, p: rp(a.p), heading: r(a.heading), leg: a.leg, done: a.done }); }
}
for (const [n, o] of [[1, {}], [6, { cols: 3, gapM: 2, sideM: 1, jitterM: 0, seed: 7 }], [20, { seed: 3 }], [20, { seed: 4 }], [7, { cols: 2, gapM: 3, sideM: 2.2, jitterM: 1, seed: 11 }]]) out.packs.push({ n, opts: o, places: formation(n, o) });
for (const [name, legs] of Object.entries(legsets)) {
  for (const spec of [{ gait: 'walk', share: 1, dt: 0.1, steps: 12 }, { gait: 'gallop', share: 0.8, dt: 1 / 60, steps: 50 }, { gait: 'canter', share: 1, dt: 2, steps: 10, loop: true, startM: 9 }, { gait: 'trot', kmh: 18, dt: 5, steps: 6, offset: [1, 4] }]) {
    let s = newRide({ legs, gait: spec.gait, share: spec.share ?? 1, kmh: spec.kmh ?? null, offset: spec.offset ?? [0, 0], startM: spec.startM ?? 0, loop: !!spec.loop });
    const trail = [];
    for (let i = 0; i < spec.steps; i++) { s = rideStep(s, spec.dt); const p = ridePose(s); trail.push({ m: r(s.m), done: s.done, p: rp(p.p), heading: r(p.heading), leg: p.leg }); }
    out.rides.push({ legs: name, spec, trail });
  }
}
for (const o of [{ pos: [100, 7, 200], yaw: Math.PI / 2 }, { pos: [0, 0, 0], yaw: 0 }, { pos: [-40, 2.5, 13], yaw: -2.1 }]) for (const p of [[0, 10], [5, 0], [-3, 7.5]]) out.scene.push({ origin: { pos: o.pos, yaw: r(o.yaw) }, p, scene: rp(toScene(o, p)) });
process.stdout.write(JSON.stringify(out) + '\n');
