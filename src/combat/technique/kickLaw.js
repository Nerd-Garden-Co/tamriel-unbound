// @ts-check
// The quick kick rides the unarmed swing; what it adds is a longer reach and a harder shove, each a ruleset row held to
// its window, so no server and no file makes the leg a weapon.
import { rulesetRows } from '../../systems/rulesetRows.js';
import { tunableOf } from '../../net/rulesetTunables.js';
import { KICK_FATIGUE } from './basicBoot.js';

export const KICK_TUNABLES = Object.freeze({
  'combat.kick.KNOCKBACK_X': 1.25,
  'combat.kick.REACH_X': 1.25,
});
export const KNOCKBACK_X_MIN = 1;
export const KNOCKBACK_X_MAX = 1.5;
export const REACH_X_MIN = 1;
export const REACH_X_MAX = 1.5;
export const KICK_STRIKES = Object.freeze(['StrikeUp', 'StrikeDown', 'StrikeLeft']);
/** @param {string} state */
export const isKickStrike = (state) => KICK_STRIKES.includes(state);

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** @param {string} key @param {Readonly<Record<string, number>>|null} [tunables] */
export function tune(key, tunables = rulesetRows()) {
  if (overlay && key in overlay) return overlay[key];
  const d = KICK_TUNABLES[/** @type {keyof typeof KICK_TUNABLES} */ (key)];
  if (d === undefined) throw new Error(`kick tunable ${key} is not declared`);
  return tunableOf(tunables, key, d);
}
/** @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in KICK_TUNABLES)) throw new Error(`kick tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}

/** @param {number} v @param {number} lo @param {number} hi */
const held = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo);

// A player's body is shoved by the duel's own law, so the leg's bonus stays out of player-versus-player blows.
/** @param {{ pvp?: boolean }} [opts] */
export const kickKnockbackX = ({ pvp = false } = {}) => (pvp ? 1 : held(tune('combat.kick.KNOCKBACK_X'), KNOCKBACK_X_MIN, KNOCKBACK_X_MAX));
/** @param {number} speed @param {{ pvp?: boolean }} [opts] */
export const kickKnockback = (speed, opts = {}) => speed * kickKnockbackX(opts);
export const kickReachX = () => held(tune('combat.kick.REACH_X'), REACH_X_MIN, REACH_X_MAX);
/** @param {number} reach */
export const kickReach = (reach) => reach * kickReachX();
// Basic Boot spends its 11 raw where a swing spends DFU's 11 on the port's exertion scale, and every host already charges
// a melee hit frame the swing's cost: the kick's own door charges the rest.
export const kickFatigueCost = () => KICK_FATIGUE;
/** @param {number} swingCost */
export const kickSurcharge = (swingCost) => Math.max(0, KICK_FATIGUE - (Number.isFinite(swingCost) ? swingCost : 0));
