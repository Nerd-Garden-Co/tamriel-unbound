// @ts-check
// Every number is the server's ruleset row and every law capped: Speed pays past 100 without moving DFU's line.

import { MAX_STAT_VALUE, liveStat } from '../systems/statMods.js';
import { speedOverMax } from '../net/firmament/firmamentLaw.js';
import { rulesetRows } from '../systems/rulesetRows.js';
import { tunableOf } from '../net/rulesetTunables.js';
import { registerSwingTempoCeil, registerBowCooldownFloor } from '../characters/weaponStates.js';

export const SPEED_PAYS_TUNABLES = Object.freeze({
  'combat.swing.TEMPO_CEIL': 1,
  'combat.bow.COOLDOWN_FLOOR_S': 0.5,
  'combat.SPEED_FOOTWORK_PER': 20,
  'fatigue.RUN_SPEED_SCALE': 200,
  'mount.RIDER_SPEED_HANDLING': 0.2,
});

/** Footwork never moves a blow's chance by more than this, whatever the row reads. */
export const FOOTWORK_CAP = 3;
/** The run's fatigue never drops under 70% of DFU's band nor rises past 125%, whatever the row reads. */
export const RUN_SCALE_MIN = 0.7;
export const RUN_SCALE_MAX = 1.25;
/** The rider's hands move a mount's handling at most 10% either way, whatever the row reads. */
export const RIDER_HANDLING_SPAN_MAX = 0.2;

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: a test's overlay, else the server ruleset's row on an online page, else the default.
 *  @param {string} key @param {Readonly<Record<string, number>>|null} [tunables] */
export function tune(key, tunables = rulesetRows()) {
  if (overlay && key in overlay) return overlay[key];
  const d = SPEED_PAYS_TUNABLES[/** @type {keyof typeof SPEED_PAYS_TUNABLES} */ (key)];
  if (d === undefined) throw new Error(`speed tunable ${key} is not declared`);
  return tunableOf(tunables, key, d);
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw.
 *  @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in SPEED_PAYS_TUNABLES)) throw new Error(`speed tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}

/** The Speed these laws read off a sheet: the live Speed, or the SPD-50 stand-in for the pre-chargen record that carries
 *  no `speed` key at all (scenes/shared.js motorStats' rule, so the motor and these laws read one Speed).
 *  @param {any} entity */
export const sheetSpeed = (entity) => (entity?.stats?.speed != null ? liveStat(entity, 'speed') : 50);

/** The highest Speed the swing tempo reads: 100 and the TEMPO_CEIL share (held to 0..1, so no row reads past the
 *  sheet) of the firmament's Speed over-max. */
export const swingTempoCeil = () => MAX_STAT_VALUE + Math.max(0, Math.min(1, tune('combat.swing.TEMPO_CEIL'))) * Math.max(0, speedOverMax());

/** The bow's reload: DFU's `line`, never quicker than the COOLDOWN_FLOOR_S row - itself held to 0..`lineAt100` (DFU's
 *  reload at Speed 100), so no row slows DFU's own line. @param {number} line @param {number} lineAt100 */
export const bowCooldownFloored = (line, lineAt100) => Math.max(line, Math.max(0, Math.min(lineAt100, tune('combat.bow.COOLDOWN_FLOOR_S'))));

/** The points a defender's Speed takes off the chance of a blow against it: one each SPEED_FOOTWORK_PER points past 50
 *  (a slow one gives them back), capped at FOOTWORK_CAP either way; the row at 0 (or no Speed) turns it off.
 *  @param {number} speed */
export function speedFootwork(speed) {
  const per = tune('combat.SPEED_FOOTWORK_PER');
  if (!(per > 0) || !Number.isFinite(speed)) return 0;
  return Math.max(-FOOTWORK_CAP, Math.min(FOOTWORK_CAP, Math.floor((speed - 50) / per)));
}

/** The share of DFU's running fatigue a runner pays: down one RUN_SPEED_SCALE-th a point of Speed past 50 (up below
 *  it), held to RUN_SCALE_MIN..RUN_SCALE_MAX; the row at 0 (or no Speed) pays DFU's band whole. @param {number} speed */
export function runFatigueScale(speed) {
  const span = tune('fatigue.RUN_SPEED_SCALE');
  if (!(span > 0) || !Number.isFinite(speed)) return 1;
  return Math.max(RUN_SCALE_MIN, Math.min(RUN_SCALE_MAX, 1 - (speed - 50) / span));
}

/** The rider's hands on a mount: Free Rein's acceleration, braking and turn and the saddle's ramp quicken by up to half
 *  the RIDER_SPEED_HANDLING span (held to 0..0.2) at Speed 100 and slow by as much at 0; 1 at 50, and past 100 the
 *  hands are already full - the horse's PACE stays the horse's own; no Speed handed in, no change.
 *  @param {number|null|undefined} speed */
export function riderHandling(speed) {
  const span = Math.max(0, Math.min(RIDER_HANDLING_SPAN_MAX, tune('mount.RIDER_SPEED_HANDLING')));
  if (!Number.isFinite(speed)) return 1;
  return 1 - span / 2 + span * Math.max(0, Math.min(1, speed / 100));
}

/** weaponStates.js is a leaf (tools/neutral/build-viewer.mjs pastes its source), so the swing's ceiling and the bow's
 *  floor reach it by registration, made as this module loads - every combat page loads it through combat/formulas.js. */
export function installSpeedPays() {
  registerSwingTempoCeil(swingTempoCeil);
  registerBowCooldownFloor(bowCooldownFloored);
}
installSpeedPays();
