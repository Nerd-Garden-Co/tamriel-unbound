// @ts-check
// M2-5: the shipped starting sets (vendor/usable-starting-equipment/StartingSets.json, one a classic class, written
// off ARENA2's CLASS*.CFG by tools/usableStartingSets.mjs through startingSetLaw.js and pinned equal to it), the set
// a player is owed, and the top-up the opening quest line's step hands over (quest/startingEquipmentAction.js).
import SHIPPED from '../../../vendor/usable-starting-equipment/StartingSets.json' with { type: 'json' };
import { ARCHER_ARROWS } from '../startingGear.js';
import { ARROW_TEMPLATE } from './useLaw.js';
import { usableSetFor, rowItem, FALLBACK } from './startingSetLaw.js';
import { createWeapon } from '../../combat/enemyEquipment.js';
import { addItem } from '../inventory.js';
import { isModHeld } from '../modSettings.js';

export const PACK = 'usable-starting-equipment';
export const STARTING_SETS = SHIPPED;

/** the whole-mod switch is a G key - the ruleset's row, never the
 *  player's. The Rust twin declares the same name in tuo_tunables (combat/usable_start/sets.rs); the pack's Mods-pane
 *  row (every pack.json switch stands one) is read by nothing here and is MODSET-1's to retire. */
export const USABLE_START_TUNABLES = Object.freeze({
  'usableStartingEquipment.enabled': 1,   // 1 the opening quest line offers the set, 0 the step completes and offers nothing
});

/** The switch: the ruleset's row, and the pack not held.
 *  @param {number} [enabled] */
export const startingSetsOn = (enabled = USABLE_START_TUNABLES['usableStartingEquipment.enabled']) => !isModHeld(PACK) && enabled !== 0;

/** The shipped set of a classic class (its rows copied), or null past the table. */
export const shippedSetFor = (classIndex) => SHIPPED.sets.find((s) => s.classIndex === classIndex)?.items.map((r) => ({ ...r })) ?? null;

/** The set the player is owed: the law over the LIVE career (a class pack's CLASS file may differ from ARENA2's, and
 *  the shipped rows are its record, not its source); a class past the table - the builder's own, a pack's appended
 *  class - as a custom class (every one takes AssignStartingGear's longsword). */
export function startingSetFor(entity) {
  const career = entity?.career ?? null;
  if (!career) return [];
  const classIndex = Number.isInteger(entity?.careerIndex) ? entity.careerIndex : -1;
  return usableSetFor(career, classIndex, shippedSetFor(classIndex) == null, FALLBACK);
}

/** Does the bag hold the row - a piece of the same group and template, whatever its metal? */
export const holdsRow = (items, row) => (items ?? []).some((it) => it.group === row.group && it.templateIndex === row.templateIndex);

/** The rows of the set the bag lacks, minted and added at the back (CreateWeapon's arrow arm for the arrows, the
 *  stack written after as ItemHelper does). Answers the rows given. */
export function ensureStartingSet(entity, set, rolls = Math.random) {
  const given = [];
  entity.items = entity.items ?? [];
  for (const row of set) {
    if (holdsRow(entity.items, row)) continue;
    const it = row.templateIndex === ARROW_TEMPLATE
      ? { ...createWeapon(ARROW_TEMPLATE, 0, rolls), stackCount: row.stackCount ?? ARCHER_ARROWS }
      : rowItem(row);
    addItem(entity.items, it, 'back');
    given.push({ ...row });
  }
  return given;
}
