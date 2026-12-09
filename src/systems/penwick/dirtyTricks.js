// @ts-check
// MB-L3b: The Penwick Papers' dirty tricks, off the IL [DirtyTricks, <PeepDoor>d__28] - what a click in Steal, Grab
// or Info mode does to a door or a foe: this phase the dispatch, the door chock/unchock and the peep's placement;
// the blind, the boot and the diversion follow (phase 7, same file). Pure law over plain records; the peeper
// camera, the HUD overlay, the sounds and the door are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;

/** PlayerActivateModes. */
export const MODE = Object.freeze({ Steal: 0, Grab: 1, Info: 2, Talk: 3 });
export const LOCKPICKING_SKILL = 13;
export const TRICK_TEXT = Object.freeze({ NoFreeHand: 'NoFreeHand', NotEnoughLockpickingSkill: 'NotEnoughLockpickingSkill', DoorChocked: 'DoorChocked', DoorUnchocked: 'DoorUnchocked', DoorJammed: 'DoorJammed', OutOfPebbles: 'OutOfPebbles' });
/** MobileTypes that blind back [DirtyTricks::sneakyTypes]: Bard, Burglar, Rogue, Thief. */
export const SNEAKY_TYPES = Object.freeze([134, 135, 136, 138]);
/** MobileTypes a blinding cannot touch [DirtyTricks::resistant]: Ghost, Vampire, Vampire Ancient, Wraith, Gargoyle, Lich, Harpy... as the mod lists them. */
export const BLIND_RESISTANT = Object.freeze([35, 37, 38, 36, 6, 20, 2]);
/** The chocked door's mark: FailedSkillLevel -1 [ChockDoor]. */
export const JAMMED = -1;
export const PEEP_TEXTURE = Object.freeze({ crouched: 'PeepSlit', standing: 'PeepHole' });
/** The key the peep waits out, as the IL numbers it (42: PrintScreen in the port's table - pinned as the mod has it). */
export const PEEP_HOLD_ACTION = 42;
export const PEEP_CROUCH_ROLL = -90;

/**
 * The click's dispatch [CheckAttemptTrick]: which trick, or why none. `p`: { hasCollider, handAnimation, mode,
 * entity: null | { team, isEnemy }, sheathed, distance, layerDefault, door: null | { closed, locked, failedSkillLevel },
 * facing, freeHand, crouching, flatDistance, peeping, features: { blinding, chock, diversion, boot, peep } }.
 */
export function checkAttemptTrick(p) {
  if (!p.hasCollider) return { handled: false, trick: null, messages: [] };
  if (p.entity) {
    if (p.entity.team === 1) return { handled: false, trick: null, messages: [] };
    if (!p.entity.isEnemy) return { handled: false, trick: null, messages: [] };
    if (p.sheathed) return { handled: false, trick: null, messages: [] };
  }
  const f = p.features;
  if (p.mode === MODE.Steal) {
    if (f.blinding && p.entity && p.distance <= T['penwick.tricks.blindRange'] && p.facing) {
      if (!p.freeHand) return { handled: true, trick: null, messages: [TRICK_TEXT.NoFreeHand] };
      if (p.handAnimation) return { handled: true, trick: null, messages: [] };
      return { handled: true, trick: 'blind', messages: [] };
    }
    if (f.chock && p.door && p.door.closed && p.distance <= T['penwick.tricks.chockRange']) {
      if (!p.door.locked) return { handled: true, trick: 'chock', messages: [] };
      if (p.door.failedSkillLevel < 0) return { handled: true, trick: 'unchock', messages: [] };
      return { handled: false, trick: null, messages: [] };
    }
    if (f.diversion && p.layerDefault && p.distance > T['penwick.tricks.diversionBeyond']) {
      if (!p.freeHand) return { handled: true, trick: null, messages: [TRICK_TEXT.NoFreeHand] };
      if (p.handAnimation) return { handled: true, trick: null, messages: [] };
      return { handled: true, trick: 'diversion', messages: [] };
    }
    return { handled: false, trick: null, messages: [] };
  }
  if (p.mode === MODE.Grab) {
    if (f.boot && p.entity && p.distance <= T['penwick.tricks.bootRange'] && !p.crouching) {
      if (p.handAnimation) return { handled: true, trick: null, messages: [] };
      return { handled: true, trick: 'boot', messages: [] };
    }
    return { handled: false, trick: null, messages: [] };
  }
  if (p.mode === MODE.Info) {
    if (f.peep && p.door && p.door.closed && p.flatDistance <= T['penwick.tricks.peepReach']) {
      if (p.peeping) return { handled: true, trick: null, messages: [] };
      return { handled: true, trick: 'peep', messages: [] };
    }
  }
  return { handled: false, trick: null, messages: [] };
}

/** Chock an unlocked closed door [ChockDoor]: crouched, facing against its swing, Lockpicking 20+: the jam's lock = skill / 5 - 1, at most 19. */
export function chockDoor(p) {
  if (!p.crouching) return { handled: false, why: 'standing' };
  if (!(p.angle > T['penwick.tricks.chockFacing'])) return { handled: false, why: 'facing' };
  if (p.skill < T['penwick.tricks.chockSkill']) return { handled: true, why: 'skill', messages: [{ key: TRICK_TEXT.NotEnoughLockpickingSkill, arg: LOCKPICKING_SKILL }] };
  const lockValue = Math.min(Math.trunc(p.skill / T['penwick.tricks.chockPerSkill']) - 1, T['penwick.tricks.chockLockCap']);
  return { handled: true, why: null, lockValue, failedSkillLevel: JAMMED, sound: 'PickedLockSound', messages: [TRICK_TEXT.DoorChocked] };
}

/** Unchock a jammed door [UnchockDoor]: crouched, facing against its swing: the lock falls to 0 and the mark clears. */
export function unchockDoor(p) {
  if (!p.crouching) return { handled: false, why: 'standing' };
  if (!(p.angle > T['penwick.tricks.chockFacing'])) return { handled: false, why: 'facing' };
  return { handled: true, why: null, startingLockValue: 0, failedSkillLevel: 0, sound: 'PickedLockSound', messages: [TRICK_TEXT.DoorUnchocked] };
}

/**
 * Where the peep looks from [<PeepDoor>d__28]: crouched, from the floor under the door (found within 5, lifted 0.1)
 * through the slit; standing, from the door's centre at eye height, shifted along the door and up by the door's own
 * world place; the camera looks through the door against the hit's normal.
 * `p`: { crouching, doorCenter, floorHit: null | { distance, point }, playerY, normal }.
 */
export function peepPlacement(p) {
  let position;
  if (p.crouching) {
    if (!p.floorHit) return { ok: false, why: 'no-floor' };
    if (p.floorHit.distance > T['penwick.tricks.peepUnderReach']) return { ok: false, why: 'floor-far' };
    position = [p.floorHit.point[0], p.floorHit.point[1] + T['penwick.tricks.peepUnderLift'], p.floorHit.point[2]];
  } else {
    const c = p.doorCenter;
    const offsetX = (Math.abs(c[0] % 10) - T['penwick.tricks.peepXShift']) / T['penwick.tricks.peepXDivisor'];
    const offsetY = Math.abs(c[2] % 10) / T['penwick.tricks.peepYDivisor'] - T['penwick.tricks.peepYLift'];
    position = [c[0], p.playerY + offsetY, c[2]];
    if (angleToForward(p.normal) !== 90) position[0] += offsetX; else position[2] += offsetX;
  }
  const lookAt = [position[0] - p.normal[0], position[1] - p.normal[1], position[2] - p.normal[2]];
  return { ok: true, position, lookAt, texture: p.crouching ? PEEP_TEXTURE.crouched : PEEP_TEXTURE.standing, roll: p.crouching ? PEEP_CROUCH_ROLL : 0, settleSeconds: T['penwick.tricks.peepSettle'], holdAction: PEEP_HOLD_ACTION };
}

/** Vector3.Angle(normal, forward) in degrees, as the IL compares it to 90 (a door across z keeps its hole along x). */
export function angleToForward(n) {
  const l = Math.hypot(n[0], n[1], n[2]);
  if (!(l > 0)) return 0;
  const c = Math.min(1, Math.max(-1, n[2] / l));
  return (Math.acos(c) * 180) / Math.PI;
}

/** Whether the peep goes on [<PeepDoor>d__28's loop]: the door still closed, and no key but the held one pressed. */
export const peepContinues = (doorClosed, anyKeyDown, holdActionDown) => doorClosed && !(anyKeyDown && !holdActionDown);

/** A trick on a foe makes it and its team hostile [CommitHostileAct]: the nearby same-team foes (25 units) too, when it was not. */
export function hostileAct(target, nearby) {
  if (!target.hasMotor) return { hostile: [], attacker: false };
  if (target.hostile) return { hostile: [], attacker: true };
  const hostile = nearby.filter((e) => e.team !== 1 && e.team === target.team).map((e) => e.id);
  return { hostile, attacker: true, reach: 25 };
}
