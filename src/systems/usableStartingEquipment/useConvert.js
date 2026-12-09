// @ts-check
// M2-5: ConvertEquipment over an entity (vendor/usable-starting-equipment/il, IL_0364-IL_0467 and the three helpers)
// - the host half of useLaw.js. The bag is listed once, then each listed piece is dyed, rebuilt or let go as its
// verdict says: a rebuilt piece is a fresh mint at the back of the bag (CreateItem + Apply*Material, AddItem Back,
// no stacking) and the old one leaves; a piece of armour let go becomes one random garment (ArmorNotPossible, a
// shirt for a cuirass, trousers for greaves, shoes for boots); a shield or weapon let go pays 5..29 gold. The mod's
// Update ran this ten game-seconds after OnStartGame; the port's door is the opening quest line's step
// (quest/startingEquipmentAction.js, (a)), so there is no clock here. One departure, named: DFU's
// RemoveItem leaves a worn piece on the paperdoll's table, the port unequips it first.
import { isWalked, verdictFor } from './useLaw.js';
import { isEnchanted, addItem, addGoldPieces } from '../inventory.js';
import { isEquipped, unequipSlot } from '../equip.js';
import { weaponOfMaterial, armorOfMaterial } from '../../combat/enemyEquipment.js';
import { mintCondition, setItemFields, templateByIndex } from '../item/itemTemplates.js';
import { isShieldTemplate } from '../armorMaterials.js';
import { weaponDyeColor } from '../../characters/weapons.js';
import { armorDyeColor } from '../item/itemDye.js';
import { DYE_COLORS } from '../../characters/dyes.js';

const CUIRASS = 102, GREAVES = 104, BOOTS = 108;
/** ArmorNotPossible's clothing draws, UnityEngine.Random.Range(lo, hi) - hi excluded: the wide draw first, then the
 *  piece's own. */
export const CLOTHING_DRAWS = Object.freeze({
  male: Object.freeze({ any: [151, 182], [CUIRASS]: [163, 174], [GREAVES]: [151, 153], [BOOTS]: [147, 151] }),
  female: Object.freeze({ any: [182, 217], [CUIRASS]: [200, 210], [GREAVES]: [190, 192], [BOOTS]: [186, 190] }),
});
/** ShieldNotPossible / WpnNotPossible: `Random.Range(5, 30)` gold. */
export const LOST_GOLD = Object.freeze([5, 30]);

const range = (rolls, lo, hi) => lo + Math.floor(rolls() * (hi - lo));
const mint = (item) => mintCondition(setItemFields(item));

/** CreateMensClothing / CreateWomensClothing with variant -1 (RandomizeClothingVariant's `Range(0, variants)`) and
 *  the default Blue dye. */
export function garmentFor(female, item, rolls) {
  const draws = female ? CLOTHING_DRAWS.female : CLOTHING_DRAWS.male;
  let templateIndex = range(rolls, draws.any[0], draws.any[1]);
  const own = draws[item.templateIndex];
  if (own) templateIndex = range(rolls, own[0], own[1]);
  const variants = templateByIndex(templateIndex)?.variants ?? 0;
  return mint({ group: female ? 'WomensClothing' : 'MensClothing', templateIndex, variant: variants > 0 ? range(rolls, 0, variants) : 0, dye: DYE_COLORS.Blue });
}

/** The fresh piece a verdict rebuilds: the same template at the verdict's material (a shield at leather), variant 0,
 *  its dye the metal's as ItemBuilder writes it. */
export function rebuiltFor(item, verdict) {
  if (item.group === 'Weapons') {
    const it = weaponOfMaterial(item.templateIndex, verdict.material);
    it.dyeColor = weaponDyeColor(verdict.material);
    return it;
  }
  const material = verdict.kind === 'leather' ? 0 : verdict.material;
  const it = armorOfMaterial(item.templateIndex, material, 0);
  it.dyeColor = armorDyeColor(material);
  return it;
}

const takeOut = (entity, item) => {
  const items = entity.items ?? [];
  const i = items.indexOf(item);
  if (i < 0) return false;
  if (isEquipped(item)) unequipSlot(entity, item.equipSlot);
  items.splice(i, 1);
  return true;
};
const describe = (it) => ({ group: it.group, templateIndex: it.templateIndex, material: it.material ?? 0 });

/**
 * ConvertEquipment: every walked piece of the bag as it stands, in bag order, each taken as its verdict says.
 * Answers the receipt - what was re-dyed, rebuilt, let go for a garment, let go for gold.
 * @param {any} entity @param {any} career @param {() => number} [rolls]
 */
export function convertEquipment(entity, career, rolls = Math.random) {
  const receipt = { dyed: [], rebuilt: [], garments: [], lost: [], goldPaid: 0 };
  if (!entity || !career) return receipt;
  entity.items = entity.items ?? [];
  const female = entity.gender === 'female';
  const walked = entity.items.filter(isWalked);
  for (const item of walked) {
    const verdict = verdictFor(career, item, { enchanted: isEnchanted(item) });
    switch (verdict.kind) {
      case 'unchanged': break;
      case 'dye': {
        item.dyeColor = item.group === 'Weapons' ? weaponDyeColor(item.material ?? 0) : armorDyeColor(item.material ?? 0);
        receipt.dyed.push(describe(item));
        break;
      }
      case 'material': case 'leather': case 'remint': {
        const fresh = rebuiltFor(item, verdict);
        takeOut(entity, item);
        addItem(entity.items, fresh, 'back');
        receipt.rebuilt.push({ from: describe(item), to: describe(fresh) });
        break;
      }
      case 'notPossible': {
        takeOut(entity, item);
        if (item.group === 'Armor' && !isShieldTemplate(item.templateIndex)) {
          const garment = garmentFor(female, item, rolls);
          addItem(entity.items, garment, 'back');
          receipt.garments.push({ from: describe(item), to: describe(garment) });
        } else {
          const gold = range(rolls, LOST_GOLD[0], LOST_GOLD[1]);
          addGoldPieces(entity, gold);
          receipt.goldPaid += gold;
          receipt.lost.push({ from: describe(item), gold });
        }
        break;
      }
      default: break;
    }
  }
  return receipt;
}
