// M2-9: PAINTS AND DYES - THE USE, THE SHELVES AND THE STARTING RE-DYE, pure, off the IL (vendor/paints-and-dyes/il/).
//   Paint.UseItem (IL_02f4): enemies near refuse it ("Can't use that with enemies around.", handled); the pack's armour
//   with a nativeMaterialValue other than leather's 0 - chain and plate - is listed ("(equipped)" after a worn piece);
//   none says "You have no armor or weapons to paint." (the words say weapons, the list is ItemGroups.Armor alone -
//   pinned as the mod has it). Dye.UseItem (IL_0804): the same over IsClothing, "You have no clothing to dye."
//   Paint_OnItemPicked / Dye_OnItemPicked (IL_0408 / IL_0910): sound 360, the piece's dyeColor becomes the pot's, the
//   pot leaves the collection, the window refreshes.
//   AddPaintsDyes_OnLootSpawned (IL_060c): an interior's ShopShelves (container type 4) in an Alchemist (0) or a
//   Clothing Store (6) take clamp(Range(0, Quality), 1, 12) dyes and as many paints again.
//   PaintsAndDyes_OnStartGame (IL_05e1): the item in equip slot 24 - LegsClothes - takes RandomClothingDye.
import { createPaint, createDye, isPaint, isDye, DYE_TEMPLATE, PAINT_TEMPLATE } from './paintsDyesRows.js';
import { CLOTHING_DYES } from '../../characters/dyes.js';
import { tune } from './paintsDyesTunables.js';

export const ENEMIES_NEAR_TEXT = "Can't use that with enemies around.";
export const NO_ARMOR_TEXT = 'You have no armor or weapons to paint.';
export const NO_CLOTHING_TEXT = 'You have no clothing to dye.';
export const EQUIPPED_SUFFIX = ' (equipped)';
export const PICK_SOUND = 360;
/** LootContainerTypes.ShopShelves and the two shops (BuildingTypes.Alchemist, ClothingStore). */
export const SHOP_SHELVES = 4;
export const PAINTED_SHOPS = Object.freeze([0, 6]);
/** The ruleset's paintsDyes.shelf.min / .max rows. */
export const shelfMin = () => tune('paintsDyes.shelf.min');
export const shelfMax = () => tune('paintsDyes.shelf.max');
/** EquipSlots.LegsClothes - the slot OnStartGame re-dyes (the IL's 24; the chest is 17). */
export const START_DYE_SLOT = 24;

const isClothing = (item) => item?.group === 'MensClothing' || item?.group === 'WomensClothing';
/** `item.ItemGroup == Armor && nativeMaterialValue != 0`: chain and plate, never leather. */
const paintable = (item) => item?.group === 'Armor' && (item.material ?? 0) !== 0;

/** The pieces a pot may be used on, in pack order: `{ index, equipped }` each. */
export function potTargets(pot, pack) {
  const take = isPaint(pot) ? paintable : isDye(pot) ? isClothing : null;
  if (!take || !Array.isArray(pack)) return [];
  return pack.flatMap((item, index) => (take(item) ? [{ index, equipped: item?.equipSlot != null }] : []));
}
/** The picker's label: the piece's long name (the host's) with " (equipped)" after a worn one. */
export const targetLabel = (longName, equipped) => `${longName}${equipped ? EQUIPPED_SUFFIX : ''}`;

/**
 * UseItem's answer: `{ refused, text }` with enemies near or nothing to use it on; else `{ pick: [targets] }` for the
 * host's list picker. Pure - the host asks enemiesNearby.
 */
export function usePot(pot, pack, { enemiesNearby = false } = {}) {
  if (!isPaint(pot) && !isDye(pot)) return null;
  if (enemiesNearby) return { refused: 'enemies', text: ENEMIES_NEAR_TEXT };
  const targets = potTargets(pot, pack);
  if (!targets.length) return { refused: 'none', text: isPaint(pot) ? NO_ARMOR_TEXT : NO_CLOTHING_TEXT };
  return { pick: targets };
}

/** OnItemPicked: the piece takes the pot's colour, the pot is spent (removed from `collection` when it is there).
 *  Answers `{ dye, sound, spent }`. */
export function applyPot(pot, target, collection = null) {
  if (!target || (!isPaint(pot) && !isDye(pot))) return null;
  target.dyeColor = pot.dyeColor;
  let spent = false;
  if (Array.isArray(collection)) {
    const i = collection.indexOf(pot);
    if (i >= 0) { collection.splice(i, 1); spent = true; }
  }
  return { dye: pot.dyeColor, sound: PICK_SOUND, spent };
}

/** The mod's `Mathf.Clamp(Random.Range(0, Quality), 1, 12)` - Range(0, q) is floor(r * q) (0 when q <= 0). */
export const shelfCount = (quality, roll01) => Math.max(shelfMin(), Math.min(shelfMax(), Math.floor(Number(roll01) * Math.max(0, Number(quality) || 0))));

/** OnLootSpawned: the pots an alchemist's or clothier's shelf takes - dyes first, then paints, each lot its own roll
 *  and each pot its own colour roll. Answers the list to add (empty elsewhere). */
export function shelfPots({ containerType, buildingType, quality = 0, rolls = Math.random } = {}) {
  if (containerType !== SHOP_SHELVES || !PAINTED_SHOPS.includes(buildingType)) return [];
  const out = [];
  const dyes = shelfCount(quality, rolls());
  for (let i = 0; i < dyes; i++) out.push(createDye({ rolls }));
  const paints = shelfCount(quality, rolls());
  for (let i = 0; i < paints; i++) out.push(createPaint({ rolls }));
  return out;
}

/** OnStartGame: the LegsClothes piece re-dyed with RandomClothingDye (one of the ten clothing dyes). Answers the dye,
 *  or null with nothing worn there (the mod would throw; the port leaves the slot be). */
export function startGameDye(equipTable, roll01) {
  const item = equipTable?.[START_DYE_SLOT];
  if (!item) return null;
  const dye = CLOTHING_DYES[Math.floor(Number(roll01) * CLOTHING_DYES.length)];
  item.dyeColor = dye;
  return dye;
}

export { PAINT_TEMPLATE, DYE_TEMPLATE };
