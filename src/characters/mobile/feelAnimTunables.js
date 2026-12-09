// @ts-check
// The sprite machine's playback feel. Each row is a G tunable: it moves what a foe
// shows and when its blow's frame comes, so the ruleset carries it and no player sets it. The Rust twin declares the same
// keys (tuo-characters mobile/feel.rs). A row is read at each use, so the server ruleset moves it on an online page while
// an offline game keeps the table's.
import { hotRulesetRows, hotRows } from '../../systems/rulesetRows.js';

export const FEEL_ANIM_TUNABLES = Object.freeze({
  'feel.foe.HURT_FPS': 8,                  // DFU plays Hurt at 4: a five-frame record stood 1.25 s, now 0.625
  'feel.foe.HURT_REHIT_AFTER_FRAME': 1,    // a hit restarts a running Hurt only once its picture is past this frame
  'feel.foe.HURT_HOLDS_FEET': 1,           // a foe in Hurt is shoved, never walked: the blow reads as a blow
  'feel.sprite.ORIENT_HYST_DEG': 6,        // a new sheet only once the angle is this far past the 22.5 boundary
  'feel.sprite.ORIENT_HOLD_S': 0.1,        // ...and the sheet shown has stood this long (EotB ORIENTATION_TIME)
  // A state change restarts the frame clock, so a new state's first frame stands its whole tick; one switch per sequence
  // because it moves when a strike's damage frame lands (the owner vetoes each on its preview strip).
  'feel.sprite.RESET.attack': 1,
  'feel.sprite.RESET.ranged': 1,
  'feel.sprite.RESET.spell': 1,
  'feel.sprite.RESET.hurt': 1,
  'feel.sprite.RESET.idle': 1,
  'feel.sprite.RESET.move': 1,
  'feel.sprite.RESET.transform': 1,
  'feel.foe.DERIVED_DEATH': 0,             // 0 the classic instant corpse; 1 Hurt held, the shove finished, then the corpse
  'feel.foe.DEATH_CROSS_S': 0.15,          // the derived death's Hurt-to-corpse alpha cross
  'feel.town.YAW_TAU': 0.15,               // a townsperson's 90 degree tile turn eased, not snapped
});

/** Each row's window (FEEL-GUIDE section 8's ranges where it gives one; a switch is 0 or 1; a Hurt record's five frames;
 *  a cross or a turn no longer than half a second): a server row outside it is held to its edge, so no typo freezes a foe
 *  or flickers its sheets. */
export const FEEL_ANIM_BOUNDS = Object.freeze({
  'feel.foe.HURT_FPS': [4, 10],
  'feel.foe.HURT_REHIT_AFTER_FRAME': [0, 4],
  'feel.foe.HURT_HOLDS_FEET': [0, 1],
  'feel.sprite.ORIENT_HYST_DEG': [3, 10],
  'feel.sprite.ORIENT_HOLD_S': [0.05, 0.2],
  'feel.sprite.RESET.attack': [0, 1],
  'feel.sprite.RESET.ranged': [0, 1],
  'feel.sprite.RESET.spell': [0, 1],
  'feel.sprite.RESET.hurt': [0, 1],
  'feel.sprite.RESET.idle': [0, 1],
  'feel.sprite.RESET.move': [0, 1],
  'feel.sprite.RESET.transform': [0, 1],
  'feel.foe.DERIVED_DEATH': [0, 1],
  'feel.foe.DEATH_CROSS_S': [0, 0.5],
  'feel.town.YAW_TAU': [0.02, 0.5],
});

const animRows = hotRows(FEEL_ANIM_TUNABLES, FEEL_ANIM_BOUNDS);
let _over = null;
/** A row by its key: a test's overlay first, then the server ruleset's on an online page held to its window, else the
 *  table's. @param {string} key @param {Readonly<Record<string, number>>|null} [tunables] */
export function feelTune(key, tunables = hotRulesetRows()) {
  const o = _over?.[key];
  if (o != null) return o;
  const v = animRows(tunables).get(key);
  if (v === undefined) throw new Error(`feel: no tunable ${key}`);
  return v;
}
/** Run `fn` with some rows overridden. @template T @param {Record<string, number>} overrides @param {() => T} fn @returns {T} */
export function withFeelTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}
