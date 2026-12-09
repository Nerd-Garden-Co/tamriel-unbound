// @ts-check
// view distance and fog are the player's, for frame rate,
// under a server CEILING - the fairness guard. A P key that carries a `ceiling` row in vendor/mod-settings-authority.json
// reads the player's value clamped so it never shows MORE than the ceiling (a longer view, thinner or farther fog, a
// brighter room) while anything showing less is free. The ceiling is a G row `mods.<vendor>.<key>.ceiling` the ruleset
// carries (the dev panel's, audited; default = the mod's shipped default). tuo-settings modsettings/ceiling.rs is the twin.
import { modKeyCeiling } from './modSettingsAuthority.js';
import { modRuleValue } from './modRules.js';

/** How the player's value may differ from the ceiling: up - a higher value shows more; down - a lower value shows
 *  more; off - off shows more (a ceiling of on keeps it on); on - on shows more; pin - the choices do not order, so
 *  the ceiling is a pinned choice or CEILING_FREE. */
export const CEILING_DIRECTIONS = Object.freeze(['up', 'down', 'on', 'off', 'pin']);
export const CEILING_FREE = -1;

/** @typedef {{ kind: string, default: any, min?: number, max?: number, options?: number, direction?: string }} CeilingRow */

/** A ceiling row's value in its kind, inside the row's own bounds (a ruleset block is not clamped on the way in). @param {CeilingRow} row */
export function ceilingOfRow(row, raw) {
  if (row.kind === 'bool') return typeof raw === 'boolean' ? raw : Number(raw) !== 0;
  const n = Number(raw);
  const v = Number.isFinite(n) ? n : Number(row.default);
  const lo = row.min ?? -Infinity;
  const hi = row.kind === 'choice' && row.options ? row.options - 1 : (row.max ?? Infinity);
  return Math.max(lo, Math.min(hi, v));
}

/** The one clamp. @param {string} direction */
export function clampToCeiling(direction, value, ceiling) {
  switch (direction) {
    case 'up': return Number(value) > Number(ceiling) ? ceiling : value;
    case 'down': return Number(value) < Number(ceiling) ? ceiling : value;
    case 'on': return ceiling ? value : false;
    case 'off': return ceiling ? true : value;
    case 'pin': return Number(ceiling) < 0 ? value : Number(ceiling);
    default: return value;
  }
}

/** The ceiling in force for a bounded key (bool or number); null where the key has none. */
export function modCeilingValue(vendor, key, search) {
  const c = modKeyCeiling(vendor, key);
  return c ? ceilingOfRow(c.row, modRuleValue(vendor, c.key, search)) : null;
}

/** modSetting's P arm: the player's value under the key's ceiling; a key without one passes through. */
export function ceilingClamp(vendor, key, value, search) {
  const c = modKeyCeiling(vendor, key);
  if (!c) return value;
  return clampToCeiling(String(c.row.direction), value, ceilingOfRow(c.row, modRuleValue(vendor, c.key, search)));
}

/** Whether the player's own choice is held back by the ceiling right now (the pane's note). */
export const ceilingHolds = (vendor, key, own, search) => {
  const c = modKeyCeiling(vendor, key);
  return !!c && JSON.stringify(ceilingClamp(vendor, key, own, search)) !== JSON.stringify(own);
};
