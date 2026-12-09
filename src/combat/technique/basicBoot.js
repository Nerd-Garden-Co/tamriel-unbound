// @ts-check
// M2-2: Basic Boot 1.0.1 - the kick, off the IL (vendor/basic-boot/il/Basic_Boot.il.txt), as a BASIC
// technique of the roster: every fighter's, never a rolled line (`families` empty, so no loot door offers it), answered
// by techniqueById beside the twelve. FootWidget's LateUpdate is the press law here, KickAttack the hit-frame law; the
// screen widget that plays the kick's frames is the rig's (FPARM-1's files), which reads the plan this answers.
import { SOUND } from '../../systems/soundClips.js';

export const BASIC_BOOT_VENDOR = 'basic-boot';
export const KICK_ACTION = 'Kick';
export const KICK_FATIGUE = 11;
export const COMBO_SECONDS = 0.2;
export const VOICE_CHANCE = 20;
export const VOICE_CHANCE_LYCANTHROPE = 10;
export const CAST_RADIUS = 0.25;
export const CAST_HEIGHT_FRACTION = 0.5;
export const HAND_TO_HAND_SKILL = 30;
export const ACTION_RECEIVE_KICK = 5;
export const THUD = Object.freeze({ archive: 380, record: 2, scale: 2, fps: 20, along: 0.75, sound: SOUND.Hit2 });
export const KICK_TYPES = Object.freeze(['straight', 'roundhouse', 'side', 'random', 'nonRepeating']);
export const MIRRORS = Object.freeze(['right', 'left', 'random', 'alternating']);
/** The melee atlas state each kick plays: Straight StrikeUp (6), Roundhouse StrikeDown (1), Side StrikeLeft (3). */
export const KICK_STATES = Object.freeze({ straight: 'StrikeUp', roundhouse: 'StrikeDown', side: 'StrikeLeft' });
export const KICK_STATE_INDEX = Object.freeze({ straight: 6, roundhouse: 1, side: 3 });

/** The roster entry: a swing in DFU's view cone at the screen weapon's reach, one foe, the unarmed blow's own damage. */
export const BOOT_TECHNIQUE = Object.freeze({
  id: 'boot', name: 'Kick', families: Object.freeze([]), mech: 'swing', aim: null, base: 1.0, fatigue: KICK_FATIGUE, rawFatigue: true, cooldown: 0,
  reach: null, arc: 'view', single: true, strike: KICK_STATES.straight, toHit: 0, basic: true, unarmed: true, action: KICK_ACTION,
});
export const BASIC_TECHNIQUES = Object.freeze({ boot: BOOT_TECHNIQUE });
export const basicTechniqueById = (id) => (typeof id === 'string' && Object.hasOwn(BASIC_TECHNIQUES, id) ? BASIC_TECHNIQUES[id] : null);

const idx = (v, d, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
export const readBootSettings = (read) => Object.freeze({
  holdToAttack: bool(read('Controls.HoldToAttack'), false), kickType: idx(read('Sprite.KickType'), 0, 5), mirror: idx(read('Sprite.Mirror'), 0, 4), modernSwing: bool(read('Sprite.ModernSwing'), true),
});

/** UnityEngine.Random.Range(int, int): the max excluded. */
export const rangeInt = (rand, min, max) => (max <= min ? min : min + Math.floor(rand() * (max - min)));

/** Mirror: Alternating by the count, Random by a coin, Left against the handedness, Right with it. Answers the flip and whether the count advances. */
export function flipFor(mirror, kickCount, leftHanded, rand) {
  switch (MIRRORS[mirror]) {
    case 'alternating': return { flip: kickCount % 2 !== 0, counts: true };
    case 'random': return { flip: rand() > 0.5, counts: false };
    case 'left': return { flip: !leftHanded, counts: false };
    default: return { flip: !!leftHanded, counts: false };
  }
}
/** KickType: Non-Repeating cycles Side (every third) / Roundhouse (every other) / Straight by the count; Random one of three. */
export function kickFor(kickType, kickCount, rand) {
  const t = KICK_TYPES[kickType] ?? 'straight';
  if (t === 'nonRepeating') return { kick: kickCount % 3 === 0 ? 'side' : kickCount % 2 === 0 ? 'roundhouse' : 'straight', counts: true };
  if (t === 'random') return { kick: KICK_TYPES[rangeInt(rand, 0, 3)], counts: false };
  return { kick: t, counts: false };
}

export const startBoot = () => ({ kickCount: 0, comboTimer: 0 });

/**
 * LateUpdate: a frame of the kick key. `snap`: paused, loading, attacking (the widget's own swing), pressed (this frame),
 * held, leftHanded, dt, rand. Answers the next state and the plan of a kick started this frame ({ kick, state, flip })
 * or null. The combo count stands 0.2 s from the last press, then returns to zero (the mod's own window).
 */
export function pressKick(state, snap, settings) {
  const out = { state, plan: null };
  if (snap.paused || snap.loading) return out;
  if (!snap.attacking) {
    const go = settings.holdToAttack ? snap.held : snap.pressed;
    if (go) {
      let counts = false;
      const f = flipFor(settings.mirror, state.kickCount, snap.leftHanded, snap.rand); counts = counts || f.counts;
      const k = kickFor(settings.kickType, state.kickCount, snap.rand); counts = counts || k.counts;
      out.plan = Object.freeze({ kick: k.kick, state: KICK_STATES[k.kick], stateIndex: KICK_STATE_INDEX[k.kick], flip: f.flip });
      if (counts) { out.state = { kickCount: state.kickCount + 1, comboTimer: 0 }; return out; }
    }
  }
  if (state.kickCount > 0) {
    if (state.comboTimer > COMBO_SECONDS) out.state = { kickCount: 0, comboTimer: 0 };
    else out.state = { kickCount: state.kickCount, comboTimer: state.comboTimer + snap.dt };
  }
  return out;
}

/** The hit frame's cost and cry: 11 fatigue points raw; a combat voice one time in five, one in ten transformed. */
export const kickCost = () => KICK_FATIGUE;
export const kickVoice = (roll100, lycanthrope, combatVoices) => !!combatVoices && roll100 <= (lycanthrope ? VOICE_CHANCE_LYCANTHROPE : VOICE_CHANCE);
/** The sphere cast: from the player's position half its height up, along the camera's look, the screen weapon's reach. */
export const kickCast = (playerPos, playerHeight, look, reach) => Object.freeze({
  origin: Object.freeze([playerPos[0], playerPos[1] + playerHeight * CAST_HEIGHT_FRACTION, playerPos[2]]), dir: Object.freeze([look[0], look[1], look[2]]), radius: CAST_RADIUS, distance: reach,
});
/** The thud's place: three quarters of the way from the camera to the point. */
export const thudAt = (cameraPos, point) => [cameraPos[0] + (point[0] - cameraPos[0]) * THUD.along, cameraPos[1] + (point[1] - cameraPos[1]) * THUD.along, cameraPos[2] + (point[2] - cameraPos[2]) * THUD.along];
/**
 * What the cast's hit means. `hit`: { kind: 'foe'|'action'|'actionDoor'|'exteriorDoor'|'static'|'none', damaged } -
 * a foe takes the unarmed blow (the formula with no weapon) and a landed one tallies Hand-to-Hand; an action is bashed
 * (Receive 5) and, if it is an action door, bashed open; an exterior door bashed; static geometry thuds with Hit2.
 */
export function kickOutcome(hit) {
  const o = { blow: false, tally: null, receive: null, bashDoor: false, bashExteriorDoor: false, thud: false, sound: null, hitFlag: false };
  switch (hit?.kind) {
    case 'foe': o.blow = true; if (hit.damaged) o.tally = HAND_TO_HAND_SKILL; return o;
    case 'action': o.thud = true; o.receive = ACTION_RECEIVE_KICK; o.hitFlag = true; return o;
    case 'actionDoor': o.thud = true; o.receive = ACTION_RECEIVE_KICK; o.bashDoor = true; o.hitFlag = true; return o;
    case 'exteriorDoor': o.thud = true; o.bashExteriorDoor = true; o.hitFlag = true; return o;
    case 'static': o.thud = true; o.sound = THUD.sound; o.hitFlag = true; return o;
    default: return o;
  }
}

// the switch is a ruleset row - a kick is a blow every player can land, a rule of the fight - never a player row. The Rust twin declares the same key.
export const BASIC_BOOT_TUNABLES = Object.freeze({
  'basic_boot.enabled': 1,
});
let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : BASIC_BOOT_TUNABLES[key];
  if (v === undefined) throw new Error(`basic boot tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in BASIC_BOOT_TUNABLES)) throw new Error(`basic boot tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
