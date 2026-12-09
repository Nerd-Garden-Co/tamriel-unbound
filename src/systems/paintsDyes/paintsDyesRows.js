// M2-9 (MODS2-PLAN row M2-9): PAINTS AND DYES 1.0.3 (Ralzar, vendor/paints-and-dyes; the law off the
// DLL's IL, il/) - THE TWO ROWS. ItemTemplates.json's 555 Armor Paint and 556 Clothing Dye registered at import, each a
// custom item class in UselessItems2 (PaintsAndDyes.Init, IL_0504-IL_053f), minted with a colour of its own: a paint's
// metal is Range(15, 26) with 17 and 18 both Silver (Paint..ctor IL_0274-IL_02a8), a dye's colour Range(0, 10)
// (Dye..ctor IL_07ae-IL_07b7); the name is the colour's (PaintName / DyeName) with " Paint" / " Dye" after it. The use,
// the shelves and the starting re-dye are paintsDyesLaw.js; the pictures ride the texture door keyed by the dye's
// name, as the mod's Textures are named (555_0-0_Steel.PNG).
import PAINTS_DYES_JSON from '../../../vendor/paints-and-dyes/ItemTemplates.json' with { type: 'json' };
import { registerCustomTemplates, setItemFields, mintCondition } from '../item/itemTemplates.js';
import { tune } from './paintsDyesTunables.js';
import { DYE_COLORS, DYE_NAMES, dyeToken } from '../../characters/dyes.js';

export const PAINTS_DYES_VENDOR = 'paints-and-dyes';
export const PAINTS_DYES_TEMPLATES = Object.freeze(PAINTS_DYES_JSON.map((t) => Object.freeze({ ...t })));
registerCustomTemplates(PAINTS_DYES_TEMPLATES);

export const PAINT_TEMPLATE = 555;
export const DYE_TEMPLATE = 556;
/** RegisterCustomItem(555 / 556, ItemGroups.UselessItems2 (9), ...). */
export const PAINTS_DYES_GROUP = 'UselessItems2';

let _forced = null;
/** The switch: the ruleset's paintsDyes.enabled row, a test's override first. */
export const paintsDyesOn = () => _forced ?? (tune('paintsDyes.enabled') === 1);
export function _setPaintsDyesForTests(on) { _forced = on == null ? null : !!on; }

export const isPaint = (item) => item?.templateIndex === PAINT_TEMPLATE && item?.group === PAINTS_DYES_GROUP;
export const isDye = (item) => item?.templateIndex === DYE_TEMPLATE && item?.group === PAINTS_DYES_GROUP;

/** Paint..ctor: Random.Range(15, 26) - Iron 15 .. Daedric 25; 17 (the enum's hole) and 18 both read Silver. */
export function paintColorRoll(roll01) {
  const c = 15 + Math.floor(Number(roll01) * 11);
  return c === 17 || c === 18 ? DYE_COLORS.Silver : c;
}
/** Dye..ctor: Random.Range(0, 10) - Blue 0 .. Green 9. */
export const dyeColorRoll = (roll01) => Math.floor(Number(roll01) * 10);

/** Paint.PaintName: 18 says "Silver" (DyeColors.ToString would print its first-declared name), the rest the enum's
 *  own word. */
export const paintName = (dye) => (dye === DYE_COLORS.Silver ? 'Silver' : (DYE_NAMES[dye] ?? String(dye)));
/** Dye.DyeName: DarkBrown and LightBrown spaced, the rest the enum's own word. */
export function dyeName(dye) {
  if (dye === DYE_COLORS.DarkBrown) return 'Dark Brown';
  if (dye === DYE_COLORS.LightBrown) return 'Light Brown';
  return DYE_NAMES[dye] ?? String(dye);
}

/** A pot of paint: its metal `dye` (or rolled), named "<Metal> Paint". */
export function createPaint({ dye = null, rolls = Math.random } = {}) {
  const dyeColor = dye == null ? paintColorRoll(rolls()) : dye;
  const item = mintCondition(setItemFields({ group: PAINTS_DYES_GROUP, templateIndex: PAINT_TEMPLATE, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
  item.dyeColor = dyeColor;
  item.name = `${paintName(dyeColor)} Paint`;
  return item;
}
/** A bottle of dye: its colour `dye` (or rolled), named "<Colour> Dye". */
export function createDye({ dye = null, rolls = Math.random } = {}) {
  const dyeColor = dye == null ? dyeColorRoll(rolls()) : dye;
  const item = mintCondition(setItemFields({ group: PAINTS_DYES_GROUP, templateIndex: DYE_TEMPLATE, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
  item.dyeColor = dyeColor;
  item.name = `${dyeName(dyeColor)} Dye`;
  return item;
}

/** The mod's 21 pictures: TextureReplacement.GetName's `<archive>_0-0[_<Dye>]` - the bare file for an Unchanged
 *  (Silver) paint and as the fallback the mod's own reader takes, the rest by the dye's token. */
export const PAINT_DYE_TOKENS = Object.freeze(['Iron', 'Steel', 'Elven', 'Dwarven', 'Mithril', 'Adamantium', 'Ebony', 'Orcish', 'Daedric']);
export const CLOTHING_DYE_TOKENS = Object.freeze(['Blue', 'Grey', 'Red', 'DarkBrown', 'Purple', 'LightBrown', 'White', 'Aquamarine', 'Yellow', 'Green']);
export const PAINTS_DYES_PICTURES = Object.freeze([
  ...[null, ...PAINT_DYE_TOKENS].map((dye) => Object.freeze({ archive: PAINT_TEMPLATE, dye })),
  ...[null, ...CLOTHING_DYE_TOKENS].map((dye) => Object.freeze({ archive: DYE_TEMPLATE, dye })),
]);
export const pictureFile = (archive, dye) => `${archive}_0-0${dye ? `_${dye}` : ''}.png`;
/** The file a pot's own colour asks for (the texture door's dye token). */
export const potPictureFile = (item) => pictureFile(item.templateIndex, dyeToken(item.dyeColor));
export const paintsDyesTextureUrl = (archive, dye) => new URL(`../../../vendor/paints-and-dyes/Textures/${pictureFile(archive, dye)}`, import.meta.url).href;
