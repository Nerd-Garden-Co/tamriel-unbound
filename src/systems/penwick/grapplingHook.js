// @ts-check
// MB-L3b: The Penwick Papers' grappling hook, off the IL [GrapplingHook, FPSGrapplingHook, RopeClimbing,
// GrapplingHookAndRope, <ThrowHook>d__11] - a Hook & Rope (or Skulduggery's hook) thrown at a ledge activated in Grab
// mode becomes a climbable rope, a portable wall. Pure law: the ledge anchors over a probe (the collider the host
// answers with: ray(origin, dir, max) -> { distance, point, normal } | null, checkSphere(center, r)), the rope's
// length, the throw's wind-up and flight, the set rope's geometry, the creak. The climb itself is the climbing
// motor's (MB-M's seam, consumed by the host, never edited); the billboards, sounds and sheathing are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a); return l > 0 ? scale(a, 1 / l) : [0, 0, 0]; };
const neg = (a) => [-a[0], -a[1], -a[2]];
/** Vector3.ProjectOnPlane(v, up): the horizontal part, not normalised. */
const flat = (a) => [a[0], 0, a[2]];
export const distance = (a, b) => len(sub(a, b));

export const HOOK_TEMPLATE = 1771;
/** Ralzar's Skulduggery grappling hook, which the mod honours in the hand as well (the author's README). */
export const SKULDUGGERY_HOOK_TEMPLATE = 544;
export const HOOK_VALUE = 155;
/** DFU EquipSlots LeftHand / RightHand: the first free hand takes it. */
export const HOOK_EQUIP_SLOTS = Object.freeze([6, 7]);
export const HOOK_EQUIP_SOUND = 414;
export const HOOK_USE_TEXT = 'HookAndRopeUsage';
/** DFU SoundClips: the throw, the hook landing [ThrowHook, SetHook]. */
export const HOOK_SOUNDS = Object.freeze({ throw: 353, land: 428 });
export const HOOK_TEXT = Object.freeze({ hand: 'GrapplingHookHand', flying: 'GrapplingHookFlying', hook: 'GrapplingHook', hookHi: 'GrapplingHookHi', rope: 'Rope', ropeHi: 'RopeHi', idle: 'GrapplingHookIdle' });
export const CREAKS = Object.freeze(['Creak1', 'Creak2']);
/** Why a throw did not happen [AttemptHook's early returns]. */
export const REFUSAL = Object.freeze({ NotStatic: 'not-static', ActionObject: 'action-object', Busy: 'busy', NoHook: 'no-hook', NoLedge: 'no-ledge', TooShort: 'too-short', Worn: 'worn' });

/** A seeded stream read the IL's way: Dice100.SuccessRoll. */
export function rollsOf(rolls) {
  let at = 0;
  const next = () => { if (at >= rolls.length) throw new Error('grappling hook: the rolls ran out'); return rolls[at++]; };
  return { dice100: (chance) => Math.trunc(next() * 100) < chance, used: () => at };
}

/**
 * The anchor atop a wall the player faces [FindUpperLedgeAnchor]: off the face, headroom above, stepped in over the
 * edge with nothing in the way, the top found under; null where the ledge is not a ledge.
 */
export function findUpperLedgeAnchor(hit, probe) {
  let p = add(hit.point, scale(hit.normal, T['penwick.hook.upperStandoff']));
  if (probe.ray(p, UP, T['penwick.hook.upperHeadroom'])) return null;
  const dir = flat(hit.normal);
  p = add(p, scale(UP, T['penwick.hook.upperHeadroom']));
  if (probe.ray(p, neg(dir), T['penwick.hook.upperInset'])) return null;
  p = sub(p, scale(dir, T['penwick.hook.upperInset']));
  const top = probe.ray(p, DOWN, T['penwick.hook.upperHeadroom']);
  if (!top) return null;
  const anchor = add(hit.point, scale(dir, T['penwick.hook.upperEdgeStandoff']));
  anchor[1] = top.point[1];
  return anchor;
}

/**
 * The anchor at the lip of a drop under the player's feet [FindLowerLedgeAnchor]: pulled back toward the player and
 * lifted, the way on clear, past the lip and sunk with a clear sphere, the lip found back; null otherwise.
 */
export function findLowerLedgeAnchor(hit, playerPos, probe) {
  const toward = norm(sub(hit.point, playerPos));
  const dir = norm(flat(toward));
  let p = sub(hit.point, scale(toward, T['penwick.hook.lowerPull']));
  p[1] += T['penwick.hook.lowerLift'];
  if (probe.ray(p, dir, T['penwick.hook.lowerReach'])) return null;
  p = add(p, scale(dir, T['penwick.hook.lowerReach']));
  p[1] -= T['penwick.hook.lowerSink'];
  if (probe.checkSphere(p, T['penwick.hook.lowerClear'])) return null;
  const lip = probe.ray(p, neg(dir), T['penwick.hook.lowerReach']);
  if (!lip) return null;
  const anchor = add(lip.point, scale(dir, T['penwick.hook.lowerEdgeStandoff']));
  anchor[1] = hit.point[1];
  return anchor;
}

export const ledgeAnchor = (hit, playerPos, probe) => findUpperLedgeAnchor(hit, probe) ?? findLowerLedgeAnchor(hit, playerPos, probe);

/** The rope's length under an anchor: to the floor less the gap, or the whole coil where no floor is found. */
export function ropeLength(anchor, probe) {
  const floor = probe.ray(anchor, DOWN, T['penwick.hook.maxRopeLength']);
  return floor ? floor.distance - T['penwick.hook.floorGap'] : T['penwick.hook.maxRopeLength'];
}

/**
 * A ledge activated in Grab mode [AttemptHook]: what refuses, what the throw costs the rope, where it goes.
 * `p`: { staticHit, actionObject, throwing, handAnimation, hasHook, hasSkulduggeryHook, condition, playerPos },
 * `hit`: { point, normal }. The host's collider answers the probe; a Dice100 frays the rope before the throw.
 */
export function attemptHook(p, hit, probe, rolls) {
  if (!hit || !p.staticHit) return { ok: false, why: REFUSAL.NotStatic };
  if (p.actionObject) return { ok: false, why: REFUSAL.ActionObject };
  if (p.throwing || p.handAnimation) return { ok: false, why: REFUSAL.Busy };
  if (!p.hasHook && !p.hasSkulduggeryHook) return { ok: false, why: REFUSAL.NoHook };
  const anchor = ledgeAnchor(hit, p.playerPos, probe);
  if (!anchor) return { ok: false, why: REFUSAL.NoLedge };
  const length = ropeLength(anchor, probe);
  if (length < T['penwick.hook.minRopeLength']) return { ok: false, why: REFUSAL.TooShort, anchor, length };
  const wear = rolls.dice100(T['penwick.hook.wearChance']) ? T['penwick.hook.wearAmount'] : 0;
  const condition = p.condition - wear;
  if (condition <= 0) return { ok: true, thrown: false, why: REFUSAL.Worn, anchor, length, wear, condition };
  return { ok: true, thrown: true, why: null, anchor, length, wear, condition };
}

/** The throw's shape [ThrowHook]: up to a high anchor by the flying hook, down by a wait; a near anchor is set in the hand. */
export function throwPlan(location, length, playerPos) {
  const d = distance(location, playerPos);
  const throwUp = location[1] > playerPos[1] + T['penwick.hook.throwUpRise'];
  if (d < T['penwick.hook.nearThrow']) return { immediate: true, distance: d, throwUp, length, flight: null, waitSeconds: 0, volume: 0 };
  return { immediate: false, distance: d, throwUp, length, flight: throwUp ? flyingHookStart(location, playerPos) : null, waitSeconds: throwUp ? 0 : d / T['penwick.hook.flightSpeed'], volume: d / T['penwick.hook.throwVolumeDivisor'] };
}

/** The wind-up's start [FPSGrapplingHook::DoWindUp]: its step is fixed from the frame it starts in. */
export function windUpStart(distance, frameSeconds) {
  let max = T['penwick.hook.windUpBase'] + Math.min(T['penwick.hook.windUpCap'], Math.max(0, distance / T['penwick.hook.windUpPerUnit']));
  if (distance > T['penwick.hook.windUpFullAt']) max = 1;
  return { windUp: T['penwick.hook.windUpStart'], delta: frameSeconds * T['penwick.hook.windUpRate'], max };
}

/** One drawn frame of the wind-up [FPSGrapplingHook::OnGUI]: eased toward the top, then back down; done at zero. */
export function windUpStep(s) {
  let delta = s.delta;
  if (s.windUp >= s.max) delta = -delta;
  let step = delta * (s.max - s.windUp);
  const least = T['penwick.hook.windUpLeastStep'];
  if (Math.abs(step) < least) step = delta > 0 ? least : -least;
  const windUp = Math.min(s.max, Math.max(0, s.windUp + step));
  return { windUp, delta, max: s.max, windingUp: windUp > 0 };
}

/** The flying hook's start: one unit out from the feet toward the anchor, the way left to go. */
export function flyingHookStart(location, playerPos) {
  const direction = norm(sub(location, playerPos));
  const pos = add(playerPos, direction);
  return { pos, direction, countDown: distance(pos, location), done: false };
}

/** One frame of the flying hook: on by speed x the frame, done when the way runs out. */
export function flyingHookStep(f, frameSeconds) {
  const speed = frameSeconds * T['penwick.hook.flightSpeed'];
  const pos = add(f.pos, scale(f.direction, speed));
  const countDown = f.countDown - speed;
  return { pos, direction: f.direction, countDown, done: !(countDown > 0) };
}

/**
 * The set rope [SetHook]: the hook picture under the anchor, the rope picture hung from it, its texture repeat, its
 * collider widened across so the climbing motor finds a wall there.
 */
export function setHookGeometry(location, length, hookPixels, ropePixels, hiRes) {
  const ppu = hiRes ? T['penwick.hook.hookPixelsPerUnitHi'] : T['penwick.hook.hookPixelsPerUnit'];
  const hookSize = [hookPixels[0] / ppu, hookPixels[1] / ppu];
  const ropeSize = [T['penwick.hook.ropeWidth'], length];
  return {
    hookTexture: hiRes ? HOOK_TEXT.hookHi : HOOK_TEXT.hook,
    hookSize,
    hookPos: add(location, scale(DOWN, T['penwick.hook.hookSink'])),
    ropeTexture: hiRes ? HOOK_TEXT.ropeHi : HOOK_TEXT.rope,
    ropeSize,
    ropeLocalY: -length / 2 - hookSize[1] / 2,
    ropeTextureScale: [1, length * T['penwick.hook.ropeTextureRepeat']],
    colliderSize: [ropeSize[0] * T['penwick.hook.ropeColliderWiden'], ropeSize[1], 0],
    flyingSize: [ropePixels[0] / T['penwick.hook.flyingPixelsPerUnit'], ropePixels[1] / T['penwick.hook.flyingPixelsPerUnit']],
    landSound: HOOK_SOUNDS.land,
  };
}

/**
 * The rope's creak [RopeClimbing::Update]: only while the motor climbs, within reach of the rope and its height;
 * every two seconds a Dice100(2) creak, Creak1 or Creak2 on a coin. `s`: { paused, climbing, ropePos, ropeHeight,
 * playerPos, radius, time, lastCreak }.
 */
export function ropeCreak(s, rolls) {
  if (s.paused) return { stopAudio: false, creak: null, lastCreak: s.lastCreak };
  if (!s.climbing) return { stopAudio: true, creak: null, lastCreak: s.lastCreak };
  if (!(distance(flat(s.playerPos), flat(s.ropePos)) < s.radius + T['penwick.hook.climbReach'])) return { stopAudio: false, creak: null, lastCreak: s.lastCreak };
  if (!(Math.abs(s.playerPos[1] - s.ropePos[1]) <= (s.ropeHeight + T['penwick.hook.climbHeightPad']) / 2)) return { stopAudio: false, creak: null, lastCreak: s.lastCreak };
  if (s.time > s.lastCreak + T['penwick.hook.creakEvery'] && rolls.dice100(T['penwick.hook.creakChance'])) {
    const creak = rolls.dice100(T['penwick.hook.creakCoin']) ? CREAKS[0] : CREAKS[1];
    return { stopAudio: false, creak, volume: T['penwick.hook.creakVolume'], lastCreak: s.time };
  }
  return { stopAudio: false, creak: null, lastCreak: s.lastCreak };
}
