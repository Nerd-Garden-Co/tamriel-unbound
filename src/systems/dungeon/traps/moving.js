// Dungeon Traps 1.2.1 (GoatBoy-11) - MovingTraps.cs + LogTrap: the pendulum blade (swings all the time, no plate,
// one hit per half period, whoever stood in its path at first spared until they leave it), the crusher (rides up
// at 9 m/s, presses riders against the ceiling, squeezes survivors off, sinks at 0.6 m/s waiting for anyone
// beneath) and the chained log (a damped pendulum from 70 degrees, 5 s of swinging, 3 s winched back).
import { add, deg2rad, pose, rad2deg, scale, sub, dot, norm, sign } from './vec.js';
import { BLADE_RADIUS, BLADE_HUB, bladeAngle, bladePeriod, hung, CRUSHER_SIZE, LOG_RADIUS, LOG_RAISED } from './fits.js';
import { findLiving, hurt } from './hurt.js';
import { randomOf } from './random.js';

export const CRUSHER_THICKNESS = 0.2, CRUSHER_RISE = 9, CRUSHER_SINK = 0.6, CRUSHER_REST = 0.03;
export const LOG_DAMPING = 0.35, LOG_SWING_SECONDS = 5, LOG_WINCH_SECONDS = 3;

/** BladeTrap.Setup: the arm, the period of a real pendulum, the phase off the seed. */
export function bladeSetup(trap, seed, pivot, direction, amplitude) {
  trap.pivot = pivot; trap.swingDirection = norm(direction); trap.amplitude = amplitude;
  trap.armLength = pivot[1] - trap.at[1] - BLADE_HUB;
  trap.period = bladePeriod(trap.armLength);
  trap.phase = randomOf(seed).nextDouble() * 2 * Math.PI;
  trap.lastSign = 0; trap.nextSweepCheck = 0; trap.sweepChecked = false; trap.spared = new Set(); trap.lastHitAt = new Map();
}
/** The blade's centre at an angle: arm + half the radius below the pivot. */
export const bladeCenter = (trap, angle) => hung(trap.pivot, trap.swingDirection, angle, trap.armLength + BLADE_RADIUS / 2);

/** BladeTrap.Update: the pose, a swish at every turn, the spared set every 0.25 s, the hits in the blade's box. */
export function bladeStep(trap, world) {
  const angle = bladeAngle(trap, world.time);
  const r = pose(trap.swingDirection, angle);
  const out = { angle, hits: [] };
  const s = sign(angle);
  if (trap.lastSign !== 0 && s !== trap.lastSign) out.sound = 'SwingMediumPitch';
  trap.lastSign = s;
  if (world.time >= trap.nextSweepCheck) out.spared = updateSpared(trap, world);
  const center = bladeCenter(trap, angle);
  for (const e of findLiving(world.living, center, [BLADE_RADIUS, BLADE_RADIUS / 2, 0.12], r)) {
    const t = trap.lastHitAt.get(e.id);
    if (trap.spared.has(e.id) || (t != null && world.time - t < trap.period / 2)) continue;
    trap.lastHitAt.set(e.id, world.time);
    trap.fired++;
    const h = hurt(trap, e, add(e.pos, [0, 0.3, 0]), world);
    if (h) { h.sound = 'Hit2'; out.hits.push(h); }
  }
  return out;
}

/** Spares whoever stands in the swing's path when the blade appears, until they have left it. */
function updateSpared(trap, world) {
  trap.nextSweepCheck = world.time + 0.25;
  const reach = (trap.armLength + BLADE_RADIUS) * Math.sin(trap.amplitude * deg2rad) + BLADE_RADIUS;
  const inPath = findLiving(world.living, add(trap.at, [0, BLADE_HUB, 0]), [reach, BLADE_HUB, 0.4], pose(trap.swingDirection, 0));
  if (!trap.sweepChecked) { for (const e of inPath) trap.spared.add(e.id); trap.sweepChecked = true; return [...trap.spared]; }
  for (const id of [...trap.spared]) if (!inPath.some((e) => e.id === id)) trap.spared.delete(id);
  return [...trap.spared];
}

/** CrusherTrap.Lift-style state: the platform's top above its resting place. */
export const crusherSetup = (trap, ceilingY) => { trap.ceilingY = ceilingY; trap.floorY = trap.at[1]; trap.top = trap.at[1] + CRUSHER_REST; trap.size = CRUSHER_SIZE; };
export const crusherLift = (trap) => trap.top - trap.floorY - CRUSHER_REST;
/** The pillar below the platform: its height and whether it shows. */
export const crusherPillar = (trap) => { const h = trap.top - CRUSHER_THICKNESS - trap.floorY; return { height: h, raised: h > 0.02 }; };

/** CrusherTrap.Fire's start: the grind, 0.35 s, the riders in the box over the platform. */
export function crusherStart(trap, world) {
  const r = CRUSHER_SIZE / 2;
  trap.riders = findLiving(world.living, [trap.at[0], trap.top + 0.9, trap.at[2]], [r, 0.9, r]).map((e) => e.id);
  trap.phase = 'rising';
  return { sound: 'ActivateGrind', wait: 0.35, riders: [...trap.riders] };
}

/**
 * One frame of the crusher: rising at 9 m/s to just under the ceiling carrying its riders (a rider whose head
 * meets the ceiling is hurt and squeezed off the side); a door-close thud at the top and 0.8 s; then sinking at
 * 0.6 m/s, pausing while anyone is underneath; 1.5 s at rest ends it.
 */
export function crusherStep(trap, world, dt) {
  const out = { top: trap.top, hits: [], moved: [] };
  const r = CRUSHER_SIZE / 2;
  if (trap.phase === 'rising') {
    const highest = trap.ceilingY - 0.02;
    trap.top = Math.min(highest, trap.top + CRUSHER_RISE * dt);
    for (let i = trap.riders.length - 1; i >= 0; i--) {
      const e = world.living.find((x) => x.id === trap.riders[i]);
      if (!e) { trap.riders.splice(i, 1); continue; }
      const half = (e.height ?? 1.8) / 2;
      if (trap.top + 2 * half + 0.02 > trap.ceilingY) {
        const h = hurt(trap, e, add(e.pos, [0, half * 0.5, 0]), world);
        if (h) h.sound = 'Hit5';
        out.hits.push(h ?? { id: e.id, spared: true });
        const to = squeezeOut(trap, e, world.probe);
        e.pos = to; out.moved.push({ id: e.id, to });
        trap.riders.splice(i, 1);
      } else { e.pos = [e.pos[0], trap.top + half + 0.02, e.pos[2]]; out.moved.push({ id: e.id, to: [...e.pos] }); }
    }
    if (trap.top >= highest) { trap.phase = 'wait'; trap.waitUntil = world.time + 0.8; out.sound = 'ActivateDoorClose'; }
  } else if (trap.phase === 'wait') {
    if (world.time >= trap.waitUntil) trap.phase = 'sinking';
  } else if (trap.phase === 'sinking') {
    const below = trap.top - CRUSHER_THICKNESS - trap.floorY;
    if (below > 0.1 && findLiving(world.living, [trap.at[0], trap.floorY + below / 2, trap.at[2]], [r, below / 2 - 0.04, r]).length > 0) { out.waiting = true; return out; }
    trap.top = Math.max(trap.floorY + CRUSHER_REST, trap.top - CRUSHER_SINK * dt);
    if (trap.top <= trap.floorY + CRUSHER_REST) { trap.phase = 'rest'; trap.waitUntil = world.time + 1.5; }
  } else if (trap.phase === 'rest' && world.time >= trap.waitUntil) { trap.phase = null; out.end = true; }
  out.top = trap.top;
  return out;
}

/** A crushed survivor goes off the platform's edge, just under the ceiling, the first clear side of four. */
export function squeezeOut(trap, e, probe) {
  const half = (e.height ?? 1.8) / 2, radius = e.radius ?? 0.3;
  const y = Math.min(e.pos[1], trap.ceilingY - half - 0.05);
  const f = trap.frame;
  const dirs = [f.forward, f.right, scale(f.forward, -1), scale(f.right, -1)];
  const offset = [0, Math.max(0, half - radius), 0];
  for (const d of dirs) {
    const t = add([trap.at[0], y, trap.at[2]], scale(d, CRUSHER_SIZE / 2 + radius + 0.25));
    if (!probe.checkCapsule(sub(t, offset), add(t, offset), radius)) return t;
  }
  return add([trap.at[0], y, trap.at[2]], scale(dirs[0], CRUSHER_SIZE / 2 + radius + 0.25));
}

/** LogTrap.Setup: hung at -70 degrees (pulled back to the ceiling). */
export function logSetup(trap, pivot, direction, arm, length) {
  trap.pivot = pivot; trap.swingDirection = norm(direction); trap.armLength = arm; trap.logLength = length;
  trap.angle = -LOG_RAISED; trap.phase = 0; trap.w = 0; trap.nextHitAt = new Map();
}
export const logCenter = (trap, angle) => hung(trap.pivot, trap.swingDirection, angle, trap.armLength);
/** LogTrap.Fire's start: 0.2 s, then phase 1 with the low swish. */
export const logStart = (trap) => { trap.phase = 1; trap.w = 0; trap.swung = 0; trap.nextHitAt.clear(); return { wait: 0.2, sound: 'SwingLowPitch' }; };

/**
 * One frame of the log: 5 s of the damped pendulum (w += (-(g/arm) sin(angle) - damping w) dt), hits in the log's
 * box while |angle| < 35 and it moves, one per second per entity with a 1.6 m knock-back along the motion; then
 * 3 s winched back to -70; a second at rest ends it.
 */
export function logStep(trap, world, dt) {
  const out = { angle: trap.angle, hits: [] };
  if (trap.phase === 1) {
    const before = logCenter(trap, trap.angle);
    trap.w += (-(9.81 / trap.armLength) * Math.sin(trap.angle * deg2rad) * rad2deg - LOG_DAMPING * trap.w) * dt;
    trap.angle += trap.w * dt;
    const r = pose(trap.swingDirection, trap.angle);
    const center = logCenter(trap, trap.angle);
    const motion = sub(center, before); motion[1] = 0;
    if (Math.abs(trap.angle) < 35 && dot(motion, motion) > 0) {
      for (const e of findLiving(world.living, center, [LOG_RADIUS + 0.25, LOG_RADIUS + 0.5, trap.logLength / 2], r)) {
        const due = trap.nextHitAt.get(e.id);
        if (due != null && world.time < due) continue;
        trap.nextHitAt.set(e.id, world.time + 1);
        const h = hurt(trap, e, add(e.pos, [0, 0.5, 0]), world) ?? { id: e.id, spared: true };
        h.sound = 'Hit5';
        h.knock = knockBack(e, scale(norm(motion), 1.6), world.probe);
        out.hits.push(h);
      }
    }
    trap.swung += dt;
    if (trap.swung >= LOG_SWING_SECONDS) { trap.phase = 2; trap.winchFrom = trap.angle; trap.winched = 0; out.sound = 'ActivateRatchet'; }
  } else if (trap.phase === 2) {
    trap.winched += dt;
    trap.angle = trap.winchFrom + (-LOG_RAISED - trap.winchFrom) * Math.min(1, trap.winched / LOG_WINCH_SECONDS);
    if (trap.winched >= LOG_WINCH_SECONDS) { trap.angle = -LOG_RAISED; trap.phase = 0; trap.restUntil = world.time + 1; }
  } else if (trap.phase === 0 && trap.restUntil != null && world.time >= trap.restUntil) { trap.restUntil = null; out.end = true; }
  out.angle = trap.angle;
  return out;
}

/** LogTrap.KnockBack: the push unless the capsule would land in a wall or the entity is dead; the new position or null. */
export function knockBack(e, push, probe) {
  if (!(e.health > 0)) return null;
  const half = (e.height ?? 1.8) / 2, radius = e.radius ?? 0.3;
  const target = add(e.pos, push);
  const offset = [0, Math.max(0, half - radius), 0];
  if (probe.checkCapsule(sub(target, offset), add(target, offset), radius * 0.9)) return null;
  e.pos = target;
  return target;
}
