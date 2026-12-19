// @ts-check
// Online, a drunk potion's heal is the server's (it answers the pools); the rest of a mixed bottle (Purification's cure and
// invisibility) is laid here (and, once the server serves every potion, as the local copy of what it laid). The gate and the filter that drinks "the rest" live in this leaf.
import { rulesetRows } from './rulesetRows.js';
import { tunableOf } from '../net/rulesetTunables.js';
import { isHealHealth, isHealFatigue, isHealSpellPoints, isRegenerate, isRegenerateSpellPoints } from './effects.js';

/** an effect the server raises my pools by when it serves the bottle (health, magicka, fatigue, a regeneration) */
export const restoresMe = (e) => isHealHealth(e) || isHealFatigue(e) || isHealSpellPoints(e) || isRegenerate(e) || isRegenerateSpellPoints(e);

/** @type {(() => boolean) | null} */
let _gate = null;
/** Tests: replace the reader of the capability (null = the ruleset row again). */
export function serverServesAllPotionsWith(read) { _gate = typeof read === 'function' ? read : null; }
/** U2's CONTRACT.md reading, same door as potionsServeAll(): ruleset row alchemy.potions.SERVE_ALL = 1 (false offline and on an old server). */
const serveAllRow = () => tunableOf(rulesetRows(), 'alchemy.potions.SERVE_ALL', 0) === 1;
/** True when the server serves every recipe (alchemy.potions.SERVE_ALL = 1, the account read's word); an older server never says it, so false. */
export const serverServesAllPotions = () => { try { return (_gate ?? serveAllRow)() === true; } catch { return false; } };

let _skipRestoring = false;
/** every potion drunk inside `fn` lays only its non-restoring effects (a filtered copy of the bundle, the shared one is never touched) */
export function withoutRestoring(fn) {
  const before = _skipRestoring;
  _skipRestoring = true;
  try { return fn(); } finally { _skipRestoring = before; }
}
export const skippingRestoring = () => _skipRestoring;
/** a copy of `bundle` with the restoring effects (and on SERVE_ALL the cures) out when a drink is filtered; the bundle itself otherwise */
// a cure the server already ended on SERVE_ALL (its rider echo clears my mirror): a local copy would tell it the cure again
const curedByServer = (e) => e.type === 3 && (e.subType === 0 || e.subType === 1) && serverServesAllPotions();
export const bundleForDrink = (bundle) => (_skipRestoring ? { ...bundle, effects: bundle.effects.filter((e) => !restoresMe(e) && !curedByServer(e)) } : bundle);
