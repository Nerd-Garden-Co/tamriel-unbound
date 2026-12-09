// Dungeon Traps 1.2.1 (GoatBoy-11) - Ceiling.cs: the spiked ceiling over a closed room (the player walks in, every
// door slams and locks at 10, the ceiling comes down to head height over CeilingSeconds and hits everyone under it
// every 0.6 s) and the closing walls (two spiked walls grind in to a 1.1 m gap, squeezing everyone to the middle);
// a lever on a wall or an escape through a door beats either, and it rises again for good.
import { add, cross, scale, sub, dot, sign, UP } from './vec.js';
import { KIND } from './rules.js';
import { roomContains, roomFrame, roomHeight, isSquare } from './rooms.js';
import { findLiving, hurt } from './hurt.js';
import { randomOf } from './random.js';

export const SLAB = 0.25, SPIKE_LENGTH = 0.5, SPIKE_SPACING = 0.6, HEAD_HEIGHT = 1.8, LOWEST_TIPS = 0.4, HIT_INTERVAL = 0.6, TRIGGER_DEPTH = 1.5;
export const LOCK_VALUE = 10, RISE_SECONDS = 3, GRIND_EVERY = 1;
export const WALLS_MIN_GAP = 0.6, WALLS_HURT_GAP = 1.1;
export const CEILING_STATE = Object.freeze({ Waiting: 0, Moving: 1, Beaten: 2 });

/** CeilingTrap.Setup: the slab just under the ceiling, square or rectangular by the room, the lever off the seed. */
export function ceilingSetup(trap, room, seed, probe) {
  trap.room = room; trap.square = isSquare(room); trap.kind = trap.square ? KIND.SquareCeiling : KIND.RectCeiling;
  trap.at = room.center; trap.frame3 = roomFrame(room);
  trap.top = room.ceilingY - 0.01 - SLAB / 2;
  trap.slabY = trap.top;
  trap.state = CEILING_STATE.Waiting; trap.beatenBy = ''; trap.doorLocks = new Map(); trap.nextHitAt = new Map(); trap.nextPoll = 0; trap.nextGrind = 0;
  placeSwitch(trap, randomOf(seed), probe, () => true);
}
/** Height of the spike tips above the floor. */
export const tipHeight = (trap) => trap.slabY - SLAB / 2 - SPIKE_LENGTH - trap.room.center[1];
/** The slab's size (its scale) and the spike grid under it (SpikeMesh's counts). */
export const slabSize = (room) => [room.halfX * 2 - 0.08, SLAB, room.halfZ * 2 - 0.08];
export const spikeGrid = (halfX, halfZ) => ({ nx: Math.max(1, Math.floor(halfX * 2 / SPIKE_SPACING)), nz: Math.max(1, Math.floor(halfZ * 2 / SPIKE_SPACING)) });

/** A small iron lever at a random spot on a random allowed wall, away from the corners and the doors (40 tries). */
export function placeSwitch(trap, rng, probe, allowed) {
  const room = trap.room;
  const normals = [room.axisX, scale(room.axisX, -1), room.axisZ, scale(room.axisZ, -1)];
  const reach = [room.halfX, room.halfX, room.halfZ, room.halfZ], along = [room.halfZ, room.halfZ, room.halfX, room.halfX];
  trap.hasSwitch = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    const w = rng.next(4);
    if (!allowed(normals[w])) continue;
    const tangent = cross(UP, normals[w]);
    const s = (rng.nextDouble() * 2 - 1) * (along[w] - 0.7);
    const height = 1 + 0.6 * rng.nextDouble();
    const from = add(add(add(room.center, [0, height, 0]), scale(normals[w], reach[w] - 0.6)), scale(tangent, s));
    const h = probe.ray(from, normals[w], 1.2);
    if (!h || h.door != null) continue;
    let nearDoor = false;
    for (const d of room.doors) if (d.bounds && distanceToBounds(d.bounds, h.point) < 0.8) nearDoor = true;
    if (nearDoor) continue;
    trap.switchPoint = h.point; trap.switchNormal = h.normal;
    trap.switchBounds = { min: sub(add(h.point, scale(h.normal, 0.06)), [0.15, 0.15, 0.15]), max: add(add(h.point, scale(h.normal, 0.06)), [0.15, 0.15, 0.15]) };
    trap.hasSwitch = true;
    return { wall: w, point: h.point, normal: h.normal, attempt };
  }
  return null;
}
const distanceToBounds = (b, p) => Math.hypot(...[0, 1, 2].map((k) => Math.max(b.min[k], Math.min(b.max[k], p[k])) - p[k]));

/** Update while waiting (every 0.2 s): the player 1.5 m inside the room springs it. */
export function ceilingPoll(trap, world) {
  if (trap.state !== CEILING_STATE.Waiting || world.time < trap.nextPoll) return false;
  trap.nextPoll = world.time + 0.2;
  return !!world.playerPos && roomContains(trap.room, world.playerPos, TRIGGER_DEPTH);
}

/** Spring: the doors shut and locked at 10 (their locks remembered), two sounds, the spikes out, the speed set. */
export function spring(trap, world, settings) {
  if (trap.state !== CEILING_STATE.Waiting) return null;
  trap.state = CEILING_STATE.Moving;
  trap.fired++;
  const doors = [];
  for (const d of trap.room.doors) { trap.doorLocks.set(d.id, d.lock ?? 0); doors.push({ id: d.id, shut: true, lock: LOCK_VALUE, failedSkill: 0 }); }
  trap.nextHitAt.clear(); trap.nextGrind = 0;
  const ceilingSeconds = Math.max(1, settings.ceilingSeconds);
  let text;
  if (trap.kind === KIND.ClosingWalls) {
    text = 'The door slams shut behind you. The walls begin to grind inward...';
    trap.speed = Math.max(0.05, (trap.startD - SPIKE_LENGTH - WALLS_HURT_GAP / 2) / ceilingSeconds);
  } else {
    text = 'The door slams shut behind you. Something grinds overhead...';
    const headTipsTop = trap.room.center[1] + HEAD_HEIGHT + SPIKE_LENGTH + SLAB / 2;
    trap.speed = Math.max(0.05, (trap.top - headTipsTop) / ceilingSeconds);
  }
  return { doors, sounds: ['ActivateDoorClose', 'Parry1'], text, speed: trap.speed };
}

/** The player got out through a door (0.4 m outside the room): beaten. */
const escaped = (trap, world) => !!world.playerPos && !roomContains(trap.room, world.playerPos, -0.4);

/** One moving frame of the ceiling: down at `speed` to the lowest tips, a grind each second, the escape, the hits under head height. */
export function ceilingStep(trap, world, dt) {
  if (trap.state !== CEILING_STATE.Moving) return null;
  const out = { hits: [] };
  const room = trap.room;
  if (trap.kind === KIND.ClosingWalls) return wallsStep(trap, world, dt, out);
  const lowest = room.center[1] + LOWEST_TIPS + SPIKE_LENGTH + SLAB / 2;
  trap.slabY = Math.max(lowest, trap.slabY - trap.speed * dt);
  out.slabY = trap.slabY;
  if (world.time >= trap.nextGrind) { out.sound = 'ActivateGrind'; trap.nextGrind = world.time + GRIND_EVERY; }
  if (escaped(trap, world)) { out.beaten = beat(trap, 'escape'); return out; }
  const tips = tipHeight(trap);
  out.tips = tips;
  if (tips > HEAD_HEIGHT) return out;
  for (const e of findLiving(world.living, add(room.center, [0, tips / 2, 0]), [room.halfX - 0.1, tips / 2, room.halfZ - 0.1], trap.frame3)) {
    const due = trap.nextHitAt.get(e.id);
    if (due != null && world.time < due) continue;
    trap.nextHitAt.set(e.id, world.time + HIT_INTERVAL);
    out.hits.push(hurt(trap, e, add(e.pos, [0, 0.8, 0]), world) ?? { id: e.id, spared: true });
  }
  return out;
}

/** ClosingWallsTrap.SetupWalls: the inner faces a slab in from the real walls, the lever off the moving ones. */
export function wallsSetup(trap, room, seed, axis, halfAlong, halfSide, probe) {
  trap.room = room; trap.kind = KIND.ClosingWalls; trap.at = room.center;
  trap.moveAxis = axis; trap.halfAlong = halfAlong; trap.halfSide = halfSide;
  trap.frame3 = roomFrame(room);
  trap.wallHeight = roomHeight(room) - 0.04;
  trap.startD = trap.d = halfAlong - 0.02 - SLAB;
  trap.state = CEILING_STATE.Waiting; trap.beatenBy = ''; trap.doorLocks = new Map(); trap.nextHitAt = new Map(); trap.nextPoll = 0; trap.nextGrind = 0;
  placeSwitch(trap, randomOf(seed), probe, (normal) => Math.abs(dot(normal, axis)) < 0.5);
}
/** Distance between the two walls' spike tips. */
export const wallsGap = (trap) => 2 * (trap.d - SPIKE_LENGTH);
/** The slabs' centres at the current inner-face distance d. */
export const wallSlabs = (trap) => { const c = add(trap.room.center, [0, roomHeight(trap.room) / 2, 0]); return [1, -1].map((sgn) => add(c, scale(trap.moveAxis, sgn * (trap.d + SLAB / 2)))); };

function wallsStep(trap, world, dt, out) {
  const room = trap.room;
  trap.d = Math.max(SPIKE_LENGTH + WALLS_MIN_GAP / 2, trap.d - trap.speed * dt);
  out.d = trap.d; out.gap = wallsGap(trap);
  if (world.time >= trap.nextGrind) { out.sound = 'ActivateGrind'; trap.nextGrind = world.time + GRIND_EVERY; }
  if (escaped(trap, world)) { out.beaten = beat(trap, 'escape'); return out; }
  const reach = trap.d - SPIKE_LENGTH;
  out.squeezed = [];
  for (const e of findLiving(world.living, add(room.center, [0, roomHeight(room) / 2, 0]), [room.halfX - 0.05, roomHeight(room) / 2, room.halfZ - 0.05], trap.frame3)) {
    const radius = e.radius ?? 0.3;
    const a = dot(sub(e.pos, room.center), trap.moveAxis);
    const limit = Math.max(0, reach - radius);
    if (Math.abs(a) > limit) { e.pos = sub(e.pos, scale(trap.moveAxis, a - sign(a) * limit)); out.squeezed.push({ id: e.id, to: [...e.pos] }); }
    if (wallsGap(trap) > WALLS_HURT_GAP) continue;
    const due = trap.nextHitAt.get(e.id);
    if (due != null && world.time < due) continue;
    trap.nextHitAt.set(e.id, world.time + HIT_INTERVAL);
    out.hits.push(hurt(trap, e, add(e.pos, [0, 0.8, 0]), world) ?? { id: e.id, spared: true });
  }
  return out;
}

/** Stopped by the lever, a shot or an escape: the doors' locks restored, the rise if it was moving, the end of it. */
export function beat(trap, how) {
  const wasDown = trap.state === CEILING_STATE.Moving;
  trap.state = CEILING_STATE.Beaten;
  trap.beatenBy = how;
  const doors = [...trap.doorLocks].map(([id, lock]) => ({ id, lock }));
  if (wasDown) { trap.rising = { from: trap.kind === KIND.ClosingWalls ? trap.d : trap.slabY, t: 0 }; }
  return { how, doors, rise: wasDown };
}
/** Rise: three seconds back to the top (the walls back to startD), the spikes hidden at the end. */
export function riseStep(trap, dt) {
  if (!trap.rising) return null;
  trap.rising.t += dt;
  const k = Math.min(1, trap.rising.t / RISE_SECONDS);
  if (trap.kind === KIND.ClosingWalls) trap.d = trap.rising.from + (trap.startD - trap.rising.from) * k; else trap.slabY = trap.rising.from + (trap.top - trap.rising.from) * k;
  if (k >= 1) { trap.rising = null; return { done: true, spikesHidden: true }; }
  return { done: false };
}
export const shotTarget = (trap) => (trap.hasSwitch && trap.state !== CEILING_STATE.Beaten ? trap.switchBounds : null);
/** A shot knocks the lever: as if pulled; the player told. */
export function ceilingShot(trap, byPlayer) {
  if (trap.state === CEILING_STATE.Beaten) return null;
  const moving = trap.state === CEILING_STATE.Moving;
  const b = beat(trap, 'shot');
  const walls = trap.kind === KIND.ClosingWalls;
  return { ...b, sound: 'ActivateLockUnlock', text: byPlayer ? (moving ? (walls ? 'Your shot strikes the lever. The walls grind to a halt.' : 'Your shot strikes the lever. The ceiling grinds to a halt.') : 'Your shot knocks a small lever on the wall. Something clunks into place.') : null };
}
/** PullSwitch: info/talk describe it; beaten says so; else the lever beats the trap. */
export function pullSwitch(trap, mode) {
  if (mode === 'info' || mode === 'talk') return { text: 'A small iron lever is set into the wall.' };
  if (trap.state === CEILING_STATE.Beaten) return { text: 'The lever does not move any more.' };
  const b = beat(trap, 'switch');
  return { ...b, sound: 'ActivateLockUnlock', text: trap.kind === KIND.ClosingWalls ? 'You pull the lever. The walls grind to a halt.' : 'You pull the lever. The ceiling grinds to a halt.' };
}
export const doorsLocked = (trap, lockOf) => trap.room.doors.every((d) => lockOf(d.id) > 0);
