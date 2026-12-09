// Dungeon Traps 1.2.1 (GoatBoy-11) - what falls from the ceiling: RockfallTrap (twelve seeded rocks, the hit when
// they reach head height, once only) and NetTrap (a low wire under a high ceiling; the net falls flat, holds
// everyone under it four seconds, and lies draped over whoever it caught as a dome).
import { add, boxAlong, moveTowards } from './vec.js';
import { PLATE_SIZE } from './floor.js';
import { ROCKFALL_AREA } from './fits.js';
import { findLiving, harms, hold, hurt } from './hurt.js';
import { randomOf } from './random.js';

export const NET_HOLD_SECONDS = 4, NET_SIZE = 2.6, NET_CELLS = 24;
export const NET_TOP_RADIUS = 0.45, NET_SKIRT_RADIUS = 1.05, NET_SETTLE_SPEED = 3;
export const ROCKS = 12;

/** RockfallTrap.Fire: the grind and dust at the ceiling, 0.6 s, the rocks, the fall time to head height, the hit, the crash. */
export function rockfallTimeline(trap) {
  const fall = Math.sqrt(2 * Math.max(0.3, trap.ceilingY - trap.at[1] - 1.8) / 9.81);
  return [
    { t: 0, sound: 'ActivateGrind', puff: 'dust-top' }, { t: 0.6, rocks: true }, { t: 0.6 + fall, hit: 'rockfall' },
    { t: 0.85 + fall, sound: 'Hit5', sound2: 'ActivateDoorClose', puff: 'dust-floor', shake: true }, { t: 0.85 + fall, end: true, disarm: true },
  ];
}
/** The twelve rocks off (seed + fired): offsets within the area, down with a little drift, 0.15-0.4 m, 25 s lives. */
export function rockfallRocks(trap) {
  const rng = randomOf(trap.seed + trap.fired);
  const top = [trap.at[0], trap.ceilingY - 0.15, trap.at[2]];
  const out = [];
  for (let i = 0; i < ROCKS; i++) {
    const offset = [(rng.nextDouble() * 2 - 1) * ROCKFALL_AREA, 0, (rng.nextDouble() * 2 - 1) * ROCKFALL_AREA];
    const velocity = [rng.nextDouble() - 0.5, -1, rng.nextDouble() - 0.5];
    out.push({ pos: add(add(top, [0, -0.3, 0]), offset), velocity, radius: 0.15 + 0.25 * rng.nextDouble(), seed: trap.seed + i, lifetime: 25 });
  }
  trap.rocks = ROCKS;
  return out;
}
export const hitRockfall = (trap, world) => { trap.spent = true; return findLiving(world.living, add(trap.at, [0, 1, 0]), [ROCKFALL_AREA, 1, ROCKFALL_AREA]).map((e) => hurt(trap, e, add(e.pos, [0, 0.8, 0]), world)).filter(Boolean); };

/** NetTrap.Setup: the wire along x or z off the seed, the net bundled just under the ceiling. */
export function netSetup(trap, seed, ceilingY) {
  trap.ceilingY = ceilingY;
  trap.alongX = randomOf(seed).next(2) === 0;
  trap.wireBounds = boxAlong(add(trap.at, [0, 0.15, 0]), trap.alongX ? trap.frame.right : trap.frame.forward, PLATE_SIZE, 0.12);
  trap.fallHeight = ceilingY - 0.05 - (trap.at[1] + 0.04);
  trap.dropped = false; trap.caught = []; trap.y = trap.fallHeight; trap.v = 0;
  trap.verts = netVertices();
}
export const netShotTarget = (trap) => (!trap.dropped && !trap.disarmed ? trap.wireBounds : null);
export const netShot = (trap, byPlayer) => (trap.dropped || trap.disarmed || trap.busy ? null : { fire: true, text: byPlayer ? 'Your shot snaps a trip wire. Something drops from above!' : null });

/** The flat grid's vertex positions (local x, z), NetSize across, (Cells+1)^2 of them. */
export function netVertices() {
  const n = NET_CELLS + 1, out = [];
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) out.push([(x / NET_CELLS - 0.5) * NET_SIZE, 0, (z / NET_CELLS - 0.5) * NET_SIZE]);
  return out;
}

/**
 * One frame of the fall (Fire's loop): gravity, the fall height clamped at 0, the caught refreshed; at the floor the
 * thud, the holds, the lines, the trap disarmed (the net is down).
 */
export function netFallStep(trap, world, dt) {
  if (trap.dropped) return null;
  trap.v += 9.81 * dt;
  trap.y = Math.max(0, trap.y - trap.v * dt);
  const under = findLiving(world.living, add(trap.at, [0, 1, 0]), [NET_SIZE / 2, 1, NET_SIZE / 2]);
  trap.caught = under.filter((e) => harms(e, world.settings)).map((e) => e.id);
  const shape = netShape(trap, world.living, 0, false);
  if (trap.y > 0) return { y: trap.y, peak: shape.peak };
  trap.dropped = true;
  const out = { y: 0, peak: shape.peak, sound: 'Hit1', held: [], end: true, disarm: true };
  for (const e of under) {
    if (!harms(e, world.settings)) continue;
    hold(world.holds, e, NET_HOLD_SECONDS, world.time, world.settings);
    trap.hits++; trap.lastHit = `${e.name ?? e.id} netted`;
    out.held.push({ id: e.id, text: e.player ? 'A heavy net drops over you!' : null });
  }
  return out;
}

/** Lying on the floor: whoever leaves the net's square (plus 0.3) is let go of; the net settles flat. */
export function netRestStep(trap, world, dt) {
  if (!trap.dropped) return null;
  trap.caught = trap.caught.filter((id) => { const e = world.living.find((x) => x.id === id); return e && e.health > 0 && Math.max(Math.abs(e.pos[0] - trap.at[0]), Math.abs(e.pos[2] - trap.at[2])) <= NET_SIZE / 2 + 0.3; });
  return netShape(trap, world.living, 0, true, dt);
}

/** Every vertex at the fall height or on the dome over a caught head, whichever is higher; settling eases toward it. */
export function netShape(trap, living, fall, settle, dt = 0) {
  let peak = 0;
  const step = NET_SETTLE_SPEED * dt;
  const caught = trap.caught.map((id) => living.find((e) => e.id === id)).filter(Boolean);
  for (const v of trap.verts) {
    let target = settle ? fall : trap.y;
    for (const e of caught) target = Math.max(target, dome(trap, v, e));
    v[1] = settle ? moveTowards(v[1], target, step) : target;
    peak = Math.max(peak, v[1]);
  }
  trap.peak = peak;
  return { peak };
}
/** The net's height over a vertex when it rests on someone: a rounded top at their head, steep sides, flat on the floor. */
export function dome(trap, vertex, e) {
  const localY = e.pos[1] - (trap.at[1] + 0.04);
  const head = Math.max(0.4, Math.min(2.2, localY + (e.height != null ? e.height / 2 : 0.9) + 0.05));
  const r = Math.hypot(vertex[0] - (e.pos[0] - trap.at[0]), vertex[2] - (e.pos[2] - trap.at[2]));
  if (r <= NET_TOP_RADIUS) return head * (1 - 0.12 * (r / NET_TOP_RADIUS) * (r / NET_TOP_RADIUS));
  const t = Math.max(0, Math.min(1, (r - NET_TOP_RADIUS) / (NET_SKIRT_RADIUS - NET_TOP_RADIUS)));
  return head * 0.88 * (1 - t * t * (3 - 2 * t));
}
