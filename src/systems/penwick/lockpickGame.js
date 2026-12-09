// @ts-check
// MB-L3b: The Penwick Papers' lockpick mini-game, off the IL [LockpickWindow]: when a plain pick fails on a locked
// door (an interior action door or a building's front door) and Lockpicking is 10 or more, four tumblers fall down
// the plate's four lanes; the player catches each at the bottom with its lane's key; enough catches open the lock.
// Pure law: the entry's decisions, the two quick picks, the machine a frame and a key at a time, the cancel, the
// reward. The window, the clips, the lighting sample and the door are the host's. Every roll is handed in.
import { PENWICK_TUNABLES } from './penwickTunables.js';
import { interiorLockpickingChance, exteriorLockpickingChance } from '../../world/actionSystem.js';

const T = PENWICK_TUNABLES;

export const LOCKPICKING_SKILL = 13;
/** InputManager.Actions as the port's inputActions.js ACTIONS numbers them; 44 is Unknown, the window's "no key yet". */
export const ACTION = Object.freeze({ MoveForwards: 2, MoveBackwards: 3, TurnLeft: 4, MoveLeft: 5, TurnRight: 6, MoveRight: 7, Crouch: 11, Run: 13, RecastSpell: 21, ActivateCenterObject: 30, Sneak: 35, PrintScreen: 42, Unknown: 44 });
/** The lanes' keys [EvaluateAction]: left, forwards, backwards, right. */
export const LANE_OF_ACTION = Object.freeze({ 5: 0, 2: 1, 3: 2, 7: 3 });
/** Keys the window swallows without a lane [CheckMovementKeys]: cleared, or let be. */
export const CLEARED_ACTIONS = Object.freeze([21, 30]);
export const IGNORED_ACTIONS = Object.freeze([11, 13, 35, 42]);
export const LANES = 4;
/** The lanes' x on the plate [LockpickWindow::tumblerX]. */
export const TUMBLER_X = Object.freeze([13, 36, 59, 81]);
/** The window as the mod lays it (the pictures' own sizes; 320x200 DFU units). */
export const LAYOUT = Object.freeze({
  window: [320, 200], backdropAlpha: 0.65, dimAlpha: 0.5,
  panel: { texture: 'LockPickPanel', size: [168, 88] },
  plate: { texture: 'LockPickPlate', size: [100, 58], pos: [5, 4] },
  keyhole: { pos: [130, 32], size: [12, 28], progressColor: [0, 0.8, 0] },
  keyholePlate: { texture: 'KeyholePlate', size: [46, 47], pos: [114, 21] },
  overlay: { size: [18, 17], x0: 11, dx: 23, y: 63 },
  tumbler: { texture: 'Tumbler' },
});
export const PLATE_HEIGHT = LAYOUT.plate.size[1];
export const CLIPS = Object.freeze({ drop: 'LockpickDrop', fail: 'LockpickFail', up: 'LockpickUp', tinker: ['LockpickMetal1', 'LockpickMetal2', 'LockpickMetal3', 'LockpickMetal4'] });
export const SOUND_UNLOCK = 316;
export const GAME_TEXT = Object.freeze({ jammed: 'DoorJammed', magicLock: 'magicLock', failure: 'lockpickingFailure', success: 'lockpickingSuccess' });
/** The quick pick's answers [AttemptQuickPick]. */
export const QUICK = Object.freeze({ Failed: 0, Opened: 1, AlreadyFailed: 2 });

/** A seeded stream read the IL's way: Random.Range(float, float), Random.Range(int, int), Dice100.FailedRoll. */
export function rollsOf(rolls) {
  let at = 0;
  const next = () => { if (at >= rolls.length) throw new Error('lockpick game: the rolls ran out'); return rolls[at++]; };
  return {
    range: (min, max) => min + next() * (max - min),
    rangeInt: (min, max) => min + Math.trunc(next() * (max - min)),
    /** Dice100.FailedRoll: Random.Range(1, 101) > chance. */
    failed: (chance) => 1 + Math.trunc(next() * 100) > chance,
    /** The exterior pick's own roll, Random.Range(1, 101), kept to compare against its chance. */
    d100: () => 1 + Math.trunc(next() * 100),
    used: () => at,
  };
}

/** A building's lock [HitLockedStaticBuildingDoor]: its quality, capped; null where no locked building door is hit. */
export function buildingLock(b) {
  if (!b || !b.buildingHit || b.unlocked) return null;
  const lock = Math.min(b.quality, T['penwick.lockpick.buildingLockCap']);
  if (!b.doorsFound) return null;
  if (!(b.customDoorHit || b.staticDoorHit)) return null;
  if (b.doorType !== 1) return null;
  if (b.inside) return null;
  return { lockValue: lock, discover: true };
}

/** The plain pick on an interior door [AttemptQuickPick(DaggerfallActionDoor)]. */
export function quickPickInterior(p, rolls) {
  if (p.failedSkillLevel === p.skill) return { result: QUICK.AlreadyFailed, tallies: [], failedSkillLevel: p.failedSkillLevel, message: 'lookAtLock', opened: false };
  const tallies = [[LOCKPICKING_SKILL, 1]];
  const chance = interiorLockpickingChance(p.level, p.lockValue, p.skill);
  if (rolls.failed(chance)) return { result: QUICK.Failed, tallies, failedSkillLevel: p.skill, chance, message: null, opened: false };
  return { result: QUICK.Opened, tallies, failedSkillLevel: p.failedSkillLevel, chance, message: GAME_TEXT.success, opened: true, sound: SOUND_UNLOCK, lockValue: 0 };
}

/** The plain pick on a building's door [AttemptQuickPick(StaticBuilding)]: once failed at a skill, not again until it rises. */
export function quickPickExterior(p, rolls) {
  if (p.skill <= p.lastAttempt) return { result: QUICK.AlreadyFailed, tallies: [], lastAttempt: p.lastAttempt, message: 'lookAtLock', opened: false };
  const tallies = [[LOCKPICKING_SKILL, 1]];
  const chance = exteriorLockpickingChance(p.lockValue, p.skill);
  const roll = rolls.d100();
  if (!(chance > roll)) return { result: QUICK.Failed, tallies, lastAttempt: p.skill, chance, roll, message: null, opened: false };
  return { result: QUICK.Opened, tallies, lastAttempt: p.lastAttempt, chance, roll, message: GAME_TEXT.success, opened: true, sound: SOUND_UNLOCK, crime: true, transition: true };
}

/**
 * A locked door picked at [CheckLockpickGame]: what refuses, the plain pick first, then the game for a hand of ten.
 * `p`: { distance, door: null | { locked, lockValue, failedSkillLevel }, building: null | {...buildingLock's}, skill, level, lastAttempt }.
 */
export function gameEntry(p, rolls) {
  if (p.distance > T['penwick.lockpick.reach']) return { handled: false, why: 'far' };
  let lockValue;
  let discover = false;
  if (p.door) {
    if (!p.door.locked) return { handled: false, why: 'unlocked' };
    lockValue = p.door.lockValue;
    if (p.door.failedSkillLevel < 0) return { handled: true, why: 'jammed', messages: [GAME_TEXT.jammed] };
  } else {
    const b = buildingLock(p.building);
    if (!b) return { handled: false, why: 'no-building-door' };
    lockValue = b.lockValue;
    discover = b.discover;
  }
  if (lockValue >= T['penwick.lockpick.magicLockAt']) return { handled: true, why: 'magic', lockValue, messages: [GAME_TEXT.magicLock] };
  const quick = p.door
    ? quickPickInterior({ failedSkillLevel: p.door.failedSkillLevel, skill: p.skill, level: p.level, lockValue }, rolls)
    : quickPickExterior({ skill: p.skill, lastAttempt: p.lastAttempt, lockValue }, rolls);
  const messages = [];
  if (quick.result === QUICK.Opened) return { handled: true, why: 'opened', lockValue, discover, sheathe: true, quick, messages: [GAME_TEXT.success] };
  if (quick.result === QUICK.AlreadyFailed) messages.push('lookAtLock');
  if (quick.result === QUICK.Failed && p.skill < T['penwick.lockpick.gameSkill']) messages.push(GAME_TEXT.failure);
  if (p.skill < T['penwick.lockpick.gameSkill']) return { handled: true, why: 'no-game', lockValue, discover, sheathe: true, quick, messages };
  return { handled: true, why: 'game', lockValue, discover, sheathe: true, quick, messages };
}

/** The picks a lock needs [.ctor]: 2 + lock / 4. */
export const picksToOpen = (lockValue) => T['penwick.lockpick.picksBase'] + Math.trunc(lockValue / T['penwick.lockpick.picksPerLock']);

/** A fresh game over a lock. */
export function newGame(lockValue, plateHeight = PLATE_HEIGHT) {
  return { lockValue, max: picksToOpen(lockValue), count: 0, lanes: Array.from({ length: LANES }, () => null), overlays: Array.from({ length: LANES }, () => true), lastAction: ACTION.Unknown, plateHeight };
}

/** The plate's shade over the player's light [AdjustLighting]. */
export const lightingAlpha = (grayscale) => Math.min(1, Math.max(T['penwick.lockpick.lightMin'], T['penwick.lockpick.lightDark'] - grayscale));

/** A lane's spawn delay [AdjustTumbler]: 2.6 - log10(10 + lock). */
export const spawnDelay = (lockValue) => T['penwick.lockpick.spawnBase'] - Math.log10(T['penwick.lockpick.spawnLogBase'] + lockValue);
/** A tumbler's height [AdjustTumbler]: (34 - lock) / 2, C# integer division. */
export const tumblerHeight = (lockValue) => Math.trunc((T['penwick.lockpick.tumblerHeightBase'] - lockValue) / T['penwick.lockpick.tumblerHeightDivisor']);
/** A tumbler's fall a frame [ShiftTumbler]: the frame x (750 - reflexes x 100) / sqrt(Lockpicking). */
export const fallStep = (frameSeconds, reflexes, skill) => (frameSeconds * (T['penwick.lockpick.fallBase'] - reflexes * T['penwick.lockpick.fallPerReflex'])) / Math.sqrt(skill);

/**
 * One frame [Update -> AdjustTumblers + the tinker]: each empty lane may spawn (a float roll each), each tumbler
 * falls; one past the plate's foot is lost (a live one with progress costs a pick and the drop); the keyhole fills
 * by count / max; a tinker clip on its own roll. Returns the new state and what sounded.
 */
export function tick(s, frameSeconds, p, rolls) {
  const lanes = s.lanes.slice();
  const overlays = s.overlays.slice();
  let count = s.count;
  const sounds = [];
  for (let i = 0; i < LANES; i++) {
    const t = lanes[i];
    if (!t) {
      if (rolls.range(0, spawnDelay(s.lockValue)) < frameSeconds) {
        const h = tumblerHeight(s.lockValue);
        lanes[i] = { y: -h, h, live: true };
      }
      continue;
    }
    const y = t.y + fallStep(frameSeconds, p.reflexes, p.skill);
    let next = { ...t, y };
    if (y + t.h > s.plateHeight) {
      overlays[i] = false;
      if (y > s.plateHeight) {
        if (t.live && count > 0) { sounds.push(CLIPS.drop); count -= 1; }
        next = null;
        overlays[i] = true;
      }
    }
    lanes[i] = next;
  }
  let tinker = null;
  if (rolls.range(0, T['penwick.lockpick.tinkerWindow']) < frameSeconds) { tinker = CLIPS.tinker[rolls.rangeInt(0, CLIPS.tinker.length)]; sounds.push(tinker); }
  const progress = count / s.max;
  return { state: { ...s, lanes, overlays, count }, sounds, progress, keyholeFill: LAYOUT.keyhole.size[1] * progress, lightingAlpha: p.lighting === undefined ? null : lightingAlpha(p.lighting) };
}

/** A lane's key [PickTumbler]: early (the lane still dim) spends every pick with the fail; a live tumbler in the zone is a pick. */
export function press(s, lane) {
  if (s.overlays[lane]) {
    if (s.count > 0) return { state: { ...s, count: 0 }, sound: CLIPS.fail, picked: false, opened: false };
    return { state: s, sound: null, picked: false, opened: false };
  }
  const t = s.lanes[lane];
  if (!t || !t.live) return { state: s, sound: null, picked: false, opened: false };
  const count = s.count + 1;
  const lanes = s.lanes.slice();
  lanes[lane] = { ...t, live: false };
  const next = { ...s, lanes, count };
  if (count < s.max) return { state: next, sound: CLIPS.up, picked: true, opened: false };
  return { state: next, sound: null, picked: true, opened: true };
}

/**
 * The frame's keys [CheckMovementKeys]: the first lane key (a change from the last) picks and the rest are cleared;
 * RecastSpell / ActivateCenterObject are cleared; Crouch / Run / Sneak / PrintScreen pass; any other key closes.
 */
export function keys(s, actions) {
  let state = s;
  let handled = false;
  let close = false;
  const cleared = [];
  const results = [];
  for (const a of actions) {
    const lane = LANE_OF_ACTION[a];
    if (lane !== undefined) {
      handled = true;
      if (a !== state.lastAction) {
        state = { ...state, lastAction: a };
        const r = press(state, lane);
        state = r.state;
        results.push({ lane, ...r, state: undefined });
        if (r.opened) { close = true; break; }
      }
      break;
    }
    if (CLEARED_ACTIONS.includes(a)) { cleared.push(a); continue; }
    if (IGNORED_ACTIONS.includes(a)) continue;
    close = true;
  }
  if (!handled && !close) state = state.lastAction === ACTION.Unknown ? state : { ...state, lastAction: ACTION.Unknown };
  return { state, handled, close, clearAll: handled || cleared.length > 0, presses: results };
}

/**
 * Whether the window lets go [CancelLockpicking]: the eye's ray within reach must still land on the same closed,
 * locked door (a magic candle in the way is forgiven); a building's door must still be hit.
 * `p`: { hit: null | { parentName, isDoorCollider, doorOpen, doorLocked, customDoorHit, doorsFound, staticDoorHit }, actionDoor }.
 */
export function cancels(p) {
  if (!p.hit) return true;
  if ((p.hit.parentName ?? '').includes('MagicCandle')) return false;
  if (p.actionDoor) return !p.hit.isDoorCollider || p.hit.doorOpen || !p.hit.doorLocked;
  if (p.hit.customDoorHit) return false;
  if (!p.hit.doorsFound) return true;
  return !p.hit.staticDoorHit;
}

/** The lock opened [UnlockDoor]: the tally 1 + lock / 3; an interior door's lock falls to 0, a building's door is a crime and a way in. */
export function unlockReward(lockValue, actionDoor) {
  const tally = T['penwick.lockpick.rewardBase'] + Math.trunc(lockValue / T['penwick.lockpick.rewardPerLock']);
  return { message: GAME_TEXT.success, sound: SOUND_UNLOCK, tallies: [[LOCKPICKING_SKILL, tally]], lockValue: actionDoor ? 0 : null, crime: !actionDoor, transition: !actionDoor };
}
