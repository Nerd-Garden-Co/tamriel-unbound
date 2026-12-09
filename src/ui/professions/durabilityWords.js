// @ts-check
// The durability, repair and salvage words for the card, the tooltip and the maker windows.
// The numbers are the law's; nothing here is a law, and the words are read in the player's language.
import { t } from '../../systems/textManager.js';
import { isBroken, isSpent, repairsLeft } from '../../net/craft/durability.js';
import { repairPlan, repairStationOf } from '../../net/craft/repair.js';
import { salvageYield } from '../../net/craft/salvage.js';
import { gradeLabel, parseGradedKey } from '../../net/craft/grades.js';
import { stationWord, slotWord } from './craftWords.js';

/** The condition line a card carries: broken, spent, or the repairs left before it is. */
export function conditionLine(/** @type {any} */ item) {
  if (isBroken(item)) return t('prof.craft.sink.broken', 'Broken - it cannot be worn until it is mended.');
  if (isSpent(item)) return t('prof.craft.sink.spent', 'Worn past mending - salvage is all that is left of it.');
  const left = repairsLeft(item);
  return left > 0 ? t('prof.craft.sink.repairsLeft', '{n, plural, one {One station repair} other {# station repairs}} left before it is spent.', { n: left }) : '';
}
/** A unit's words: "2 x Prime Mithril Ingot" from a graded key (the key's own name when no material names it). */
export const unitLine = (/** @type {{ key: string, n: number }} */ u, /** @type {(bare: string) => string} */ nameOf = (k) => k) => {
  const p = parseGradedKey(u.key);
  return t('prof.craft.sink.unit', '{n} x {name}', { n: u.n, name: p ? gradeLabel(p.grade, nameOf(p.key)) : u.key });
};
/** What a repair costs and takes: "Mends to 6,272 of 6,400 (-128 for good); asks 1 x Rough Mithril Ingot at the Hearth." */
export function repairLine(/** @type {any} */ item, /** @type {{ station?: string|null, rank?: number }} */ at = {}, /** @type {(bare: string) => string} */ nameOf = (k) => k) {
  const plan = repairPlan(item, at);
  if ('error' in plan) return repairRefusalWord(plan.error);
  return t('prof.craft.sink.repair', 'Mends to {to} of {max} ({wear} off the maximum for good); asks {units} at the {station}.', { to: plan.to.max, max: plan.from.max, wear: plan.wear, units: plan.spends.map((u) => unitLine(u, nameOf)).join(', '), station: stationWord(plan.station) });
}
/** The station a piece is mended at: "mended at the Master's Workshop". */
export const repairStationLine = (/** @type {any} */ item) => t('prof.craft.sink.station', 'mended at the {station}', { station: stationWord(repairStationOf(item)) });
/** What a piece comes apart into: "Salvages to 2 x Flawless Daedric Ingot, 2 x Flawless Iron Ingot ... and a Prestige Essence." */
export function salvageLine(/** @type {any} */ item, /** @type {(bare: string) => string} */ nameOf = (k) => k) {
  const y = salvageYield(item);
  if (!y || !y.yields.length) return repairRefusalWord('salvage-not');
  const units = y.yields.map((u) => unitLine(u, nameOf)).join(', ');
  return y.prestige ? t('prof.craft.sink.salvagePrestige', 'Salvages to {units} and {n} x Prestige Essence.', { units, n: y.prestige.n }) : t('prof.craft.sink.salvage', 'Salvages to {units}.', { units });
}
/** The hit slot's word: "the blade took the damage". */
export const hitSlotLine = (/** @type {string} */ slot) => t('prof.craft.sink.hitSlot', 'the {slot} took the damage', { slot: slotWord(slot) });
/** The refusals the repair and salvage acts answer with (net/craft/acts.js repairAct / salvageAct), each a sentence. */
/** @type {Record<string, () => string>} */
const REFUSAL = {
  'repair-not': () => t('prof.craft.refusal.repairNot', 'That cannot be repaired at a station - nothing a pattern makes, or it never wears.'),
  'repair-magic': () => t('prof.craft.refusal.repairMagic', 'A magic item\'s condition is its charges - no smith mends it.'),
  'repair-undamaged': () => t('prof.craft.refusal.repairUndamaged', 'That piece wants no mending.'),
  'repair-spent': () => t('prof.craft.refusal.repairSpent', 'Worn past mending - salvage is all that is left of it.'),
  'repair-station': () => t('prof.craft.refusal.repairStation', 'A piece of that rung is mended at a station of its rung.'),
  'repair-rank': () => t('prof.craft.refusal.repairRank', 'Your rank is under what mending that pattern asks.'),
  'repair-short': () => t('prof.craft.refusal.repairShort', 'Your Stores do not hold the units the repair asks of the piece\'s own make.'),
  'salvage-not': () => t('prof.craft.refusal.salvageNot', 'Nothing a pattern makes is in that - there is nothing to salvage.'),
};
export const repairRefusalWord = (/** @type {string} */ code) => REFUSAL[code]?.() ?? code;
