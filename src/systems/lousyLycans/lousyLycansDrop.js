// M2-9: LOUSY LYCANS - DropAllItems (IL_0e6c), UnequipAll (IL_0fd0) and DeadPersonLoot (IL_14e4), pure.
//   The change into beast form tears the gear off: the thirteen worn slots (every armour and clothing slot; the
//   jewellery stays) are unequipped, then every item in the pack is dropped into a pile but a quest item, a summoned
//   one, the Spellbook (132), the Small Cart (93) and the Horse (94); what is still worn keeps its place at half
//   condition; the gold goes into the pile and the purse reads 0; a pile with anything in it is a dropped-loot
//   container (icon archive 216, record -1 - the mod's call) marked customDrop and playerOwned; "You tear off your
//   clothes and armor." The corpse the morning after (DeadPersonLoot): a random class foe (MobileTypes Range(128, 147))
//   two units ahead, dead, with two garments at half condition - a third is made and never laid down (pinned).
import { EQUIP_SLOTS } from '../equip.js';
import { GOLD_TEMPLATE } from '../inventory.js';

/** The IL's thirteen UnequipItem slots, in its order. */
export const TORN_OFF_SLOTS = Object.freeze([EQUIP_SLOTS.Head, EQUIP_SLOTS.LeftArm, EQUIP_SLOTS.RightArm, EQUIP_SLOTS.LeftHand, EQUIP_SLOTS.RightHand, EQUIP_SLOTS.Gloves, EQUIP_SLOTS.ChestArmor, EQUIP_SLOTS.ChestClothes, EQUIP_SLOTS.Cloak1, EQUIP_SLOTS.Cloak2, EQUIP_SLOTS.Feet, EQUIP_SLOTS.LegsArmor, EQUIP_SLOTS.LegsClothes]);
export const KEPT_TEMPLATES = Object.freeze([132, 93, 94]);
export const PILE_ICON = Object.freeze({ archive: 216, record: -1 });
export const TORN_OFF_TEXT = 'You tear off your clothes and armor.';
export const CORPSE_MOBILE_MIN = 128;
export const CORPSE_MOBILE_MAX = 147;
export const CORPSE_AHEAD = 2.0;
/** CreateMensClothing / CreateWomensClothing's three draws: [min, max) for the first two, the cloak fixed. */
export const MALE_GARMENTS = Object.freeze([[152, 154], [147, 151], [154, 155]]);
export const FEMALE_GARMENTS = Object.freeze([[211, 214], [186, 190], [191, 192]]);

const keptInPack = (item) => !!item?.questItem || item?.questSymbol != null || !!item?.isSummoned || KEPT_TEMPLATES.includes(item?.templateIndex);

/**
 * DropAllItems over the entity's pack: `unequip(slot)` is the host's (equip.js unequipSlot); the pile `{ items, gold,
 * icon, customDrop, playerOwned }` or null when nothing dropped; the text either way.
 */
export function dropAllItems(entity, { unequip = () => {}, goldPieces = (n) => ({ group: 'Currency', templateIndex: GOLD_TEMPLATE, stackCount: n }) } = {}) {
  for (const slot of TORN_OFF_SLOTS) unequip(slot);
  const pack = Array.isArray(entity?.items) ? entity.items : [];
  const dropped = [];
  for (const item of [...pack]) {
    if (keptInPack(item)) continue;
    if (item.equipSlot != null) { item.currentCondition = Math.trunc((item.currentCondition ?? 0) / 2); continue; }
    dropped.push(item);
  }
  for (const item of dropped) pack.splice(pack.indexOf(item), 1);
  const gold = Number(entity?.gold ?? entity?.goldPieces ?? 0) || 0;
  dropped.push(goldPieces(gold));
  if (entity) { if ('goldPieces' in entity) entity.goldPieces = 0; else entity.gold = 0; }
  const pile = dropped.length ? { items: dropped, gold, icon: PILE_ICON, customDrop: true, playerOwned: true } : null;
  return { pile, text: TORN_OFF_TEXT };
}

/** DeadPersonLoot: the corpse's kind and the garments it is laid down with (two of the three made). */
export function deadPersonLoot(female, rolls = Math.random) {
  const table = female ? FEMALE_GARMENTS : MALE_GARMENTS;
  const made = table.map(([lo, hi]) => lo + Math.floor(rolls() * (hi - lo)));
  const mobileType = CORPSE_MOBILE_MIN + Math.floor(rolls() * (CORPSE_MOBILE_MAX - CORPSE_MOBILE_MIN));
  return { mobileType, ahead: CORPSE_AHEAD, made, laid: made.slice(0, 2), halfCondition: true, dead: true };
}
