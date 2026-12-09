// @ts-check
// CRAFT-C4 (CRAFTING-DESIGN.md 6): THE WEAR HOOKS - where net/craft/durability.js's rate meets a blow. DFU wears gear
// at ONE seam, FormulaHelper.DamageEquipment's ApplyConditionDamageThroughPhysicalHit (formulas.js damageEquipment's
// `hit`, an override slot Roleplay & Realism's equipDamage module fills when it is on): the attacker's weapon on every
// landed blow, the struck part's armour or the shield that covers it. installCraftWear fills that slot with the law -
// DFU's own amount (durability.js dfuHitAmount, on the port's scale through equip.js dfuBlowWear) through the piece's
// rate - and CHAINS the override that stood before it (the mod's, when its module is on, keeps its own law: a mod the
// player turns on offline owns its wear). So every swing, shaft, foe's blow and arrow at the player wears by the one
// law with no hook in a scene, and a found Iron piece wears exactly as it did (every rate 1 - WEAR-ONE kept).
//
// What DFU never wore, and the design asks for, is the PARRIED swing: the melee resolve's zero-damage branch (the foe's
// parry sound) - blockedWear is that one line in each pool that resolves the player's swing (exteriorFoes.js,
// dungeonContext.js). Tools and kits are their own uses (smithItems.js TOOL_LIFE, repairKitUse).
import { registerFormulaOverride, formulaOverride } from '../combat/formulas.js';
import { lowerCondition, dfuBlowWear } from './equip.js';
import { wearOf, dfuHitAmount, blockedWearOf, wearRate } from '../net/craft/durability.js';

const SLOT = 'applyConditionDamageThroughPhysicalHit';
let _installed = false;
/**
 * The law's body in the slot's shape: the piece wears DFU's amount for the blow through its rate; answers true (the
 * slot's "handled"). A piece of no rate (a book in a hand) wears nothing and still answers true - DFU would have worn it.
 * @param {any} item @param {any} owner @param {number} damage @param {{ say?: ((line: string) => void)|null, rolls?: () => number }} [opts]
 */
export function wearHit(item, owner, damage, { say = null, rolls = Math.random } = {}) {
  const amount = wearOf(item, dfuBlowWear(dfuHitAmount(damage, rolls), rolls), rolls);
  if (amount > 0) lowerCondition(item, amount, owner, say);
  return true;
}
/** Fill the seam, once; the override before it (the mod's) answers first and keeps its blow when it claims it. Answers whether it installed now. */
export function installCraftWear() {
  if (_installed) return false;
  const prior = formulaOverride(SLOT);
  registerFormulaOverride(SLOT, (/** @type {any} */ item, /** @type {any} */ owner, /** @type {number} */ damage, /** @type {any} */ opts = {}) => (prior?.(item, owner, damage, opts) === true ? true : wearHit(item, owner, damage, opts)));
  _installed = true;
  return true;
}
/** TEST SEAM: the slot emptied and the latch reset, so a suite may install over a scripted prior. */
export function _uninstallCraftWearForTests() { registerFormulaOverride(SLOT, null); _installed = false; }
export const craftWearInstalled = () => _installed;
/**
 * A PARRIED SWING's wear on the player's weapon - the design's "blocked": durability.js blockedWearOf through
 * lowerCondition (a break speaks and unequips as a blow's does). Nothing for a hand, a piece of no rate, or no weapon.
 * @param {any} weapon @param {any} owner @param {() => number} [rolls] @param {((line: string) => void)|null} [say]
 */
export function blockedWear(weapon, owner, rolls = Math.random, say = null) {
  if (!weapon || wearRate(weapon) <= 0) return 0;
  const amount = blockedWearOf(weapon, rolls);
  if (amount > 0) lowerCondition(weapon, amount, owner, say);
  return amount;
}
