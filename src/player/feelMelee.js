// @ts-check
// FEEL-GUIDE 4.1-4.5: the melee feel's laws - the stop a landed blow holds the picture for, by the weapon's class; the
// camera's kick by the blade's travel; the five strike frames held by the phases' shares; the one-deep attack buffer.
// Pure, so both trees pin the same numbers. Every number here is a ruleset row (G): each moves what the screen shows
// or when the next request leaves, so the ruleset carries it and no player sets it. The Rust twin declares the same
// keys (tuo-characters combat/feel_melee.rs). A row is read at each use, so the server ruleset moves it on an online page
// while an offline game keeps the table's; every reader below holds a row to its window.
import { swingHandling, HIT_FRAME_MELEE, MELEE_NUM_FRAMES, phased } from '../characters/weaponStates.js';
import { hotRulesetRows, hotRows } from '../systems/rulesetRows.js';

export const FEEL_MELEE_TUNABLES = Object.freeze({
  'feel.hit.STOP_MS.light': 40,
  'feel.hit.STOP_MS.medium': 60,
  'feel.hit.STOP_MS.heavy': 90,
  // a kill stands its class's stop and this row's margin over the heavy one: the heavy kill holds the kill row itself
  'feel.hit.STOP_MS.kill': 120,
  'feel.melee.BUFFER_S': 0.25,
  // the five frames' shares of the swing: frames 0-1 the anticipation, frame 2 the blow, frames 3-4 the recovery
  'feel.melee.PHASE.anticipation': 0.3,
  'feel.melee.PHASE.active': 0.2,
  'feel.melee.PHASE.recovery': 0.5,
  'feel.melee.SHOW_RECOVERY': 1,
  // the Weapon Widget's wind-up draws the swing's own frames 0-1 at their tick, not the idle sprite until the blow
  'feel.melee.SHOW_ANTICIPATION': 1,
  // 4.8: a body under this share of its fatigue swings tired - the swing at TIRED_TEMPO, the extra all in the wind-up
  'feel.fatigue.TIRED_PCT': 0.2,
  'feel.fatigue.TIRED_TEMPO': 1.15,
});

const meleeRows = hotRows(FEEL_MELEE_TUNABLES);
let _over = null;
/** A row by its key: a test's overlay first, then the server ruleset's on an online page, else the table's.
 *  @param {string} key @param {Readonly<Record<string, number>>|null} [tunables] @returns {number} */
export function feelMeleeTune(key, tunables = hotRulesetRows()) {
  const o = _over?.[key];
  if (o != null) return o;
  const v = meleeRows(tunables).get(key);
  if (v === undefined) throw new Error(`feel: no tunable ${key}`);
  return v;
}
/** Run `fn` with some rows overridden. @template T @param {Record<string, number>} overrides @param {() => T} fn @returns {T} */
export function withFeelMeleeTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

/** No stop past this, whatever the rows say: a longer freeze reads as a stall, not a blow. */
export const STOP_MS_MAX = 150;
export const BUFFER_S_MIN = 0.1;
export const BUFFER_S_MAX = 0.4;
/** A tired swing never takes more than twice its rested time, whatever the row says. */
export const TIRED_TEMPO_MAX = 2;

/** The class a blow's stop and kick are weighed by - the swing law's own handling, so no second table: a quick weapon
 *  (a dagger, a fist, the beast's claws) is light, the measure (a sword, a staff in one hand) medium, and anything slower
 *  - a mace, a flail, a warhammer, an axe, any weapon in both hands - heavy. @param {number} weaponType @param {boolean} [twoHanded] */
export function hitClass(weaponType, twoHanded = false) {
  const h = swingHandling(weaponType, twoHanded);
  return h < 0.95 ? 'light' : h <= 1 + 1e-9 ? 'medium' : 'heavy';
}

// the keys stand written out: a key built per blow is a fresh string the rows' lookup hashes again every time
const STOP_KEY = Object.freeze({
  light: 'feel.hit.STOP_MS.light', medium: 'feel.hit.STOP_MS.medium', heavy: 'feel.hit.STOP_MS.heavy', kill: 'feel.hit.STOP_MS.kill',
});
/** A row of the stop table, held to 0..STOP_MS_MAX. @param {string} k */
const stopRow = (k) => clamp(num(feelMeleeTune(STOP_KEY[/** @type {keyof typeof STOP_KEY} */ (k)]), 0), 0, STOP_MS_MAX);

/** The stop a landed blow holds the picture for, in milliseconds: its class's row, a kill's margin on top, times the
 *  motion gate's scale (halved under reduced motion). @param {'light'|'medium'|'heavy'} cls @param {boolean} kill @param {number} [scale] */
export function stopMs(cls, kill = false, scale = 1) {
  const base = stopRow(cls === 'light' || cls === 'heavy' ? cls : 'medium');
  const ms = base + (kill ? Math.max(0, stopRow('kill') - stopRow('heavy')) : 0);
  return Math.min(ms, STOP_MS_MAX) * clamp(num(scale, 1), 0, 1);
}

/** The camera kick's strength by the blow: 1 adds the heavy shake. */
export const KICK_STRENGTH = Object.freeze({ light: 0.6, medium: 0.8, heavy: 1, kill: 1 });
/** The blade's travel the kick leans with: a stroke to the right +1, to the left -1, a chop or a thrust 0. @param {string} state */
export const kickSide = (state) => (state === 'StrikeRight' ? 1 : state === 'StrikeLeft' ? -1 : 0);
/** @param {'light'|'medium'|'heavy'} cls @param {boolean} kill */
export const kickStrength = (cls, kill = false) => (kill ? KICK_STRENGTH.kill : KICK_STRENGTH[cls] ?? KICK_STRENGTH.medium);

/**
 * THE STOP'S CLOCK, presentation only: the picture (the weapon in the hand, the struck sprite's frames, the camera's
 * springs and the shake) steps the share of each frame that fell outside a stop; the machine, the net and the sound
 * never read it. A blow inside a running stop carries it to the later end, never stacks a second on top.
 * Times are seconds on whatever clock the host reads; `shown(dt, now)` is the frame ending at `now`.
 */
export function createHitstop() {
  let from = -Infinity, until = -Infinity;
  return {
    /** @param {number} ms @param {number} now */
    start(ms, now) {
      if (!(ms > 0) || !Number.isFinite(now)) return;
      if (now >= until) from = now;
      until = Math.max(until, now + ms / 1000);
    },
    /** @param {number} now */
    active(now) { return now >= from && now < until; },
    /** @param {number} dt @param {number} now */
    shown(dt, now) {
      if (!(dt > 0)) return 0;
      const over = Math.min(now, until) - Math.max(now - dt, from);
      if (!(over > 0)) return dt;
      // a frame wholly inside the stop steps nothing, not a rounding's sliver
      return dt - over > 1e-9 ? dt - over : 0;
    },
    reset() { from = -Infinity; until = -Infinity; },
    get until() { return until; },
  };
}

/** The phases' shares, each held to 0..1 and taken as a share of their sum (so the swing's whole time stays the law's
 *  five frames whatever the rows); null rows read as the approved defaults. */
export function phaseShares() {
  const a = clamp(num(feelMeleeTune('feel.melee.PHASE.anticipation'), 0.3), 0, 1);
  const h = clamp(num(feelMeleeTune('feel.melee.PHASE.active'), 0.2), 0, 1);
  const r = clamp(num(feelMeleeTune('feel.melee.PHASE.recovery'), 0.5), 0, 1);
  const sum = a + h + r;
  return sum > 0 ? { anticipation: a / sum, active: h / sum, recovery: r / sum } : { anticipation: 0.3, active: 0.2, recovery: 0.5 };
}

/** 4.1: how long each of a five-frame strike's frames is held, as a multiple of the swing law's own frame - frames 0-1
 *  half the anticipation each, frame 2 the blow, frames 3-4 half the recovery each. The machine reads it per frame
 *  (characters/weaponStates.js `phases`); the five sum to five, so the swing's length is the law's own. */
export function phaseScales(shares = phaseShares(), tempo = 1) {
  // 4.8: frames 0-1 take a tired swing's whole extra, so the wind-up drags (0.30 of the swing becomes 0.45 / 1.15 =
  // 0.39) while the blow and the recovery keep their time
  const t = Number.isFinite(tempo) && tempo > 1 ? tempo : 1;
  if (_scales && _scalesOf.a === shares.anticipation && _scalesOf.h === shares.active && _scalesOf.r === shares.recovery && _scalesOf.t === t) return _scales;
  const n = MELEE_NUM_FRAMES.StrikeDown;
  const a = (shares.anticipation + (t - 1)) / HIT_FRAME_MELEE, r = shares.recovery / (n - HIT_FRAME_MELEE - 1);
  _scalesOf.a = shares.anticipation; _scalesOf.h = shares.active; _scalesOf.r = shares.recovery; _scalesOf.t = t;
  _scales = Object.freeze([a * n, a * n, shares.active * n, r * n, r * n]);
  return _scales;
}
// the machine asks every frame: one frozen answer until a row moves
let _scales = null;
const _scalesOf = { a: NaN, h: NaN, r: NaN, t: NaN };

/** 4.8: the tempo a body's swing runs at for its fatigue - TIRED_TEMPO under TIRED_PCT of its maximum, else 1; a body
 *  with no fatigue pool reads as rested. @param {number} fatigue @param {number} max */
export function tiredTempo(fatigue, max) {
  const pct = clamp(num(feelMeleeTune('feel.fatigue.TIRED_PCT'), 0.2), 0, 1);
  const tempo = clamp(num(feelMeleeTune('feel.fatigue.TIRED_TEMPO'), 1.15), 1, TIRED_TEMPO_MAX);
  return Number.isFinite(fatigue) && max > 0 && fatigue < pct * max ? tempo : 1;
}

/** 4.1's anticipation picture, on top of frames 0-1 (presentation, the kick's own shape): the classic sprite drawn this
 *  share of its height further out of view, and the view leaning against the blade's travel - a stroke to the right
 *  leans left first, to the left right, a chop or thrust lifts the look. */
export const ANTICIPATION_DRAW_OUT = 0.06;
export const ANTICIPATION_LEAN_DEG = 1.5;
export const ANTICIPATION_LIFT_DEG = 1;
/** The strike in flight is winding up: a phased melee strike on its frames before the blow. */
export const anticipating = (m) => !!m && m.state !== 'Idle' && phased(m) && m.frame < HIT_FRAME_MELEE;
/** The lean a strike begins with, in TECH_FX's screen degrees (`roll` right positive, `pitch` up positive). @param {string} state */
export function strikeLeanOf(state) {
  const side = kickSide(state);
  return side ? { roll: -side * ANTICIPATION_LEAN_DEG, pitch: 0 } : { roll: 0, pitch: ANTICIPATION_LIFT_DEG };
}

/** Whether the recovery frames show (the Weapon Widget's Recovery Hide is overridden while this row stands); a switch
 *  row is held to 0..1. */
export const showRecovery = () => clamp(num(feelMeleeTune('feel.melee.SHOW_RECOVERY'), 1), 0, 1) !== 0;
/** Whether the Weapon Widget's wind-up draws the swing's own frames 0-1 (its Windup row is overridden while this stands). */
export const showAnticipation = () => clamp(num(feelMeleeTune('feel.melee.SHOW_ANTICIPATION'), 1), 0, 1) !== 0;

/** The buffer's window in seconds, held to its range. */
export const bufferS = () => clamp(num(feelMeleeTune('feel.melee.BUFFER_S'), 0.25), BUFFER_S_MIN, BUFFER_S_MAX);
/** A cast click this late in the last cast's recovery waits for it rather than being lost (the 0.7 s recovery stays). */
export const CAST_BUFFER_S = 0.2;

/**
 * 4.3 THE ATTACK BUFFER: a press refused because a swing is still running is kept if it came in the swing's last
 * `bufferS()` seconds, and the next swing starts with it on the first frame the machine is idle again. One deep: a
 * later press replaces it; a press earlier than the window is dropped, never queued.
 */
export function createAttackBuffer() {
  /** @type {any} */
  let held = null;
  return {
    /** A refused press: `what` the press as its caller will replay it, `left` the seconds the swing has to run. */
    press(what, left) {
      if (Number.isFinite(left) && left >= 0 && left <= bufferS()) { held = what; return true; }
      return false;
    },
    /** The press kept, taken once; null when none. */
    take() { const h = held; held = null; return h; },
    clear() { held = null; },
    get held() { return held; },
  };
}
