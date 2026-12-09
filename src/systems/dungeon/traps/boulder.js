// Dungeon Traps 1.2.1 (GoatBoy-11) - Boulder.cs: the boulder waiting at a corridor's top, the trip wire further down
// (walked into, pulled in grab mode, cut in steal mode, snapped by a shot), the roll (2.5 m/s^2 plus six times the
// slope, 1.5-8 m/s), the shove and the blows every 0.6 s to whoever is in front, and the break at the path's end.
import { add, boxAlong, cross, dot, norm, scale, sub, lookFrame, UP, rad2deg } from './vec.js';
import { RADIUS, pointAt, wirePosition } from './runs.js';
import { BOULDER_STATE } from './rules.js';
import { findLiving, hurt, setsOff } from './hurt.js';
import { randomOf } from './random.js';

export const WIRE_HEIGHT = 0.25, RELEASE = 0.6, ACCEL = 2.5, MAX_SPEED = 8, MIN_SPEED = 1.5, HIT_INTERVAL = 0.6, RUMBLE_EVERY = 0.7;

const wallDistance = (from, dir, probe) => { const h = probe.ray(from, dir, 3); return h ? h.distance : 1.5; };

/** BoulderTrap.Setup: the wire a little past the middle, wall to wall, the ball at the top. */
export function boulderSetup(trap, run, probe) {
  trap.run = run;
  trap.wireDistance = wirePosition(run);
  trap.at = pointAt(run, trap.wireDistance);
  trap.frame3 = lookFrame(run.direction);
  trap.state = BOULDER_STATE.Waiting;
  const side = cross(UP, run.direction);
  const at = add(trap.at, [0, WIRE_HEIGHT, 0]);
  const left = wallDistance(at, scale(side, -1), probe), right = wallDistance(at, side, probe);
  trap.halfWidth = (left + right) / 2;
  trap.wireMiddle = add(at, scale(side, (right - left) / 2));
  trap.wireLength = left + right;
  trap.wireBounds = boxAlong(trap.wireMiddle, side, left + right, 0.12);
  trap.ball = add(pointAt(run, 0), [0, RADIUS, 0]);
  trap.ballTilt = [trap.seed % 360, Math.trunc(trap.seed / 7) % 360, 0];
  trap.travelled = 0; trap.speed = 0; trap.nextHitAt = new Map();
  trap.occupied = false; trap.polled = false; trap.nextPoll = 0;
}
export const ballPosition = (trap) => (trap.state === BOULDER_STATE.Broken ? null : trap.ball);
export const shotTarget = (trap) => (trap.state === BOULDER_STATE.Waiting && !trap.disarmed ? trap.wireBounds : null);

/** The wire's poll: the box across the corridor at the wire, 0.4 m high and 0.25 m thick. */
export function pollWire(trap, world, items = false) {
  if (trap.state !== BOULDER_STATE.Waiting || world.time < trap.nextPoll) return false;
  trap.nextPoll = world.time + 0.1;
  const center = add(trap.at, [0, 0.4, 0]), half = [trap.halfWidth, 0.4, 0.25];
  const on = findLiving(world.living, center, half, trap.frame3);
  const now = on.length > 0 || items;
  const fire = now && !trap.occupied && trap.polled && (items || setsOff(on, trap.at, world.playerPos, world.settings));
  trap.occupied = now; trap.polled = true;
  return fire;
}

/** Releases the boulder: the click, the first grind, the roll after 0.6 s. */
export function boulderTrigger(trap, now) {
  if (trap.state !== BOULDER_STATE.Waiting) return false;
  trap.state = BOULDER_STATE.Rolling;
  trap.fired++;
  trap.detected = true;
  trap.wireShown = false;
  trap.nextHitAt.clear();
  trap.travelled = 0; trap.speed = 0;
  trap.rollStart = now + RELEASE;
  trap.nextRumble = trap.rollStart + 0.7;
  return true;
}
export function boulderDisarm(trap) {
  if (trap.state !== BOULDER_STATE.Waiting) return false;
  trap.state = BOULDER_STATE.Disarmed; trap.wireShown = false; trap.disarmed = true;
  return true;
}
/** A shot snaps the wire: revealed, the player told, the ball released. */
export function boulderShot(trap, byPlayer, now) {
  if (trap.state !== BOULDER_STATE.Waiting || trap.disarmed) return null;
  trap.detected = true;
  boulderTrigger(trap, now);
  return byPlayer ? 'Your shot snaps the trip wire. Something rumbles up the corridor...' : null;
}

/**
 * Boulder.Roll for one frame: speed by the slope ahead, the ball along the run (turning step/R radians), a rumble
 * every 0.7 s, whoever is in front hit now and every 0.6 s and shoved ahead of the ball (not into a wall); the
 * break at the path's end. Returns what happened.
 */
export function boulderStep(trap, world, dt) {
  if (trap.state !== BOULDER_STATE.Rolling || world.time < trap.rollStart) return null;
  const run = trap.run;
  const slope = pointAt(run, trap.travelled)[1] - pointAt(run, trap.travelled + 1)[1];
  trap.speed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, trap.speed + (ACCEL + slope * 6) * dt));
  const step = trap.speed * dt;
  trap.travelled += step;
  const out = { hits: [], shoved: [] };
  if (trap.travelled >= run.pathLength) {
    trap.travelled = run.pathLength;
    trap.ball = add(pointAt(run, trap.travelled), [0, RADIUS, 0]);
    out.broke = boulderBreak(trap);
    return out;
  }
  const c = add(pointAt(run, trap.travelled), [0, RADIUS, 0]);
  trap.ball = c;
  out.spin = step / RADIUS * rad2deg;
  if (world.time >= trap.nextRumble) { out.sound = 'ActivateGrind'; trap.nextRumble = world.time + RUMBLE_EVERY; }
  const side = cross(UP, run.direction);
  for (const e of findLiving(world.living, add(c, scale(run.direction, RADIUS * 0.5)), [RADIUS, RADIUS, RADIUS * 0.6], trap.frame3)) {
    const radius = e.radius ?? 0.3, height = e.height ?? 1.8;
    const due = trap.nextHitAt.get(e.id);
    if (due == null || world.time >= due) {
      out.hits.push(hurt(trap, e, add(e.pos, scale(run.direction, -radius)), world) ?? { id: e.id, spared: true });
      trap.nextHitAt.set(e.id, world.time + HIT_INTERVAL);
    }
    if (!(e.health > 0)) continue;
    const p = e.pos;
    const lateral = dot(sub(p, c), side);
    const ahead = Math.min(trap.travelled + RADIUS + radius + 0.05, run.pathLength);
    const target = add(pointAt(run, ahead), scale(side, lateral));
    target[1] = pointAt(run, ahead)[1] + height / 2 + 0.05;
    if (dot(sub(target, p), run.direction) <= 0) continue;
    const offset = [0, Math.max(0, height / 2 - radius), 0];
    if (world.probe.checkCapsule(sub(target, offset), add(target, offset), radius * 0.9)) continue;
    e.pos = target;
    out.shoved.push({ id: e.id, to: target });
  }
  return out;
}

/** The break: chunks fly (10, seeded), dust, a crash, the shake if the player is near. */
export function boulderBreak(trap) {
  trap.state = BOULDER_STATE.Broken;
  const c = trap.ball;
  const chunks = chunkBurst(c, trap.run.direction, trap.speed, trap.seed);
  trap.chunks = chunks.length; trap.dustPuffs = 14;
  return { at: c, sounds: ['StormLightningThunder', 'Hit5'], chunks, dust: 14, shake: c };
}

/** RockChunk.Burst: ten chunks off the seed, back off the wall it hit, outwards and up. */
export function chunkBurst(center, direction, speed, seed) {
  const rng = randomOf(seed);
  const out = [];
  for (let i = 0; i < 10; i++) {
    const random = [rng.nextDouble() - 0.5, rng.nextDouble() - 0.5, rng.nextDouble() - 0.5];
    const velocity = add(add(scale(direction, -speed * 0.3), scale(random, 5)), [0, 2 + 2 * rng.nextDouble(), 0]);
    out.push({ pos: add(center, scale(random, RADIUS)), velocity, radius: 0.18 + 0.22 * rng.nextDouble(), seed: seed + i, lifetime: 6 });
  }
  return out;
}

/**
 * RockChunk.Update: gravity, a ray along the step (plus the radius), a bounce at 0.35 with the spin halved, at
 * rest once slow on a floor; shrinking over the last second, gone at its lifetime.
 */
export function chunkStep(chunk, probe, dt) {
  chunk.age = (chunk.age ?? 0) + dt;
  if (chunk.age > chunk.lifetime) { chunk.gone = true; return; }
  if (chunk.age > chunk.lifetime - 1) chunk.scale = chunk.lifetime - chunk.age;
  if (chunk.resting) return;
  chunk.velocity = add(chunk.velocity, [0, -9.81 * dt, 0]);
  const step = scale(chunk.velocity, dt);
  const len = Math.hypot(step[0], step[1], step[2]);
  const hit = len > 0 ? probe.ray(chunk.pos, step, len + chunk.radius) : null;
  if (hit) {
    chunk.pos = add(hit.point, scale(hit.normal, chunk.radius));
    const v = chunk.velocity, n = hit.normal;
    chunk.velocity = scale(sub(v, scale(n, 2 * dot(v, n))), 0.35);
    chunk.spin = (chunk.spin ?? 400) * 0.5;
    if (Math.hypot(...chunk.velocity) < 0.6 && n[1] > 0.6) chunk.resting = true;
  } else chunk.pos = add(chunk.pos, step);
}
export { norm };
