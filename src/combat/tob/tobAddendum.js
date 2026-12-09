// @ts-check
// M2-3: the Tome of Battle Addendum 1.0.1 (RedRoryOTheGlen & SamTheSalmon) - three weapons Daggerfall
// never had, each its own class off the IL (vendor/tome-of-battle-addendum/il/Tome_of_Battle_Addendum.il.txt): the
// crossbow (ItemCrossbow), the spear (ItemSpear), the cesti (ItemKnuckles); their templates (ItemTemplates.json), the
// paper-doll pictures by gender with the rect beside each, and the two registrations SetupWeapons sends - Weapon Widget's
// registerCustomWeapon (the sprite set's name and its overrides) and Tome of Battle's registerWeaponOverride (reach,
// cleave, the crossbow's reload / zoom / missile). The settings are the ruleset's rows (tobTunables.js).
import { T, TOB_ADDENDUM_VENDOR } from './tobTunables.js';
import { isModHeld } from '../../systems/modSettings.js';
import TEMPLATES_JSON from '../../../vendor/tome-of-battle-addendum/ItemTemplates.json' with { type: 'json' };

export const CROSSBOW = 1307, SPEAR = 1308, CESTI = 1309;
/** The templates, verbatim (ItemTemplates.json). */
export const ADDENDUM_TEMPLATES = Object.freeze(TEMPLATES_JSON.map((t) => Object.freeze({ ...t })));
/** The inventory archive by the player's gender (1 = female: 112391; else 112392) and each weapon's record. */
export const inventoryArchive = (gender) => (gender === 1 ? 112391 : 112392);
export const INVENTORY_RECORD = Object.freeze({ [CROSSBOW]: 1, [SPEAR]: 2, [CESTI]: 3 });
/** The paper-doll picture's file stem: `<archive>_<record>-0[_<Metal>]` - the Addendum ships an XML rect beside each. */
export const dollPicture = (templateIndex, gender, metalName = null) => `${inventoryArchive(gender)}_${INVENTORY_RECORD[templateIndex]}-0${metalName ? `_${metalName}` : ''}`;

/** Each class as the IL answers it: the animation sheet (WeaponType), both hands, the skill it swings with (the IL's
 *  own numbers: the crossbow 32, the spear 2, the cesti 4 - the mod's values, pinned as they are), its sounds, its name
 *  and the Weapon Widget sprite set's name. */
export const ADDENDUM_CLASSES = Object.freeze({
  [CROSSBOW]: Object.freeze({ name: 'Crossbow', filename: 'CROSSBOW', weaponType: 14, hands: 2, skillId: 32, equipSound: 416, swingSound: 3, groupIndex: 0, bluntNote: null }),
  [SPEAR]: Object.freeze({ name: 'Spear', filename: 'SPEAR', weaponType: 0, hands: 2, skillId: 2, equipSound: 380, swingSound: 105, groupIndex: 0, bluntNote: null }),
  [CESTI]: Object.freeze({ name: 'Cesti', filename: 'KNUCKLES', weaponType: 10, hands: 2, skillId: 4, equipSound: 417, swingSound: 106, groupIndex: 0, bluntNote: 'isBluntWeapon in its template' }),
});

/** Each weapon's base damage: the crossbow's and the spear's spans are the ruleset's; the cesti's add theirs to the
 *  fists' (CalculateHandToHandMin/MaxDamage at the live Hand-to-Hand). */
export function baseDamage(templateIndex, { handToHandMin = 0, handToHandMax = 0 } = {}, tun = null) {
  if (templateIndex === CROSSBOW) return [T(tun, 'tob.addendum.crossbow.damageMin'), T(tun, 'tob.addendum.crossbow.damageMax')];
  if (templateIndex === SPEAR) return [T(tun, 'tob.addendum.spear.damageMin'), T(tun, 'tob.addendum.spear.damageMax')];
  if (templateIndex === CESTI) return [handToHandMin + T(tun, 'tob.addendum.knuckles.damageMin'), handToHandMax + T(tun, 'tob.addendum.knuckles.damageMax')];
  return null;
}
/** The long name: the material's word before the item's. */
export const longName = (materialName, templateIndex) => `${materialName} ${ADDENDUM_CLASSES[templateIndex]?.name ?? ''}`;
export const enabled = (templateIndex, tun = null) => !isModHeld(TOB_ADDENDUM_VENDOR) && (templateIndex === CROSSBOW ? T(tun, 'tob.addendum.crossbow.enabled') : templateIndex === SPEAR ? T(tun, 'tob.addendum.spear.enabled') : templateIndex === CESTI ? T(tun, 'tob.addendum.knuckles.enabled') : 0) > 0;

/** Which of the three ships an enchanted sheet (registerCustomWeapon's hasMagicTextures): the spear alone. */
export const HAS_MAGIC_SHEET = Object.freeze({ [CROSSBOW]: false, [SPEAR]: true, [CESTI]: false });
/** SetupWeapons' registerCustomWeapon rows for Weapon Widget: [template, filename, hasMagicTextures, overrideRecovery,
 *  overrideAlignment, overrideMirror, overrideOffset] - the spear's mirror and recovery overrides are its settings
 *  (Mirror off by the shipped json; the IL's own field default is on and LoadSettings sets it from the json). */
export function customWeaponRows(tun = null, { spearMirror = false } = {}) {
  const rows = [];
  if (enabled(CROSSBOW, tun)) rows.push([CROSSBOW, 'CROSSBOW', false, false, false, false, true]);
  if (enabled(SPEAR, tun)) rows.push([SPEAR, 'SPEAR', true, true, true, spearMirror, true]);
  if (enabled(CESTI, tun)) rows.push([CESTI, 'KNUCKLES', false, false, false, true, false]);
  return rows;
}
/** SetupWeapons' registerWeaponOverride rows for Tome of Battle: [template, reach, cleave, reloadTime, drawZoom, drawScale,
 *  drawTime, missileSpeed, missileSpread] - the crossbow's draw scale 0 and draw time 999 are the .ctor's (no setting). */
export function weaponOverrideRows(tun = null) {
  const rows = [];
  if (enabled(CROSSBOW, tun)) rows.push([CROSSBOW, 0, 0, T(tun, 'tob.addendum.crossbow.reloadTime'), T(tun, 'tob.addendum.crossbow.drawZoom'), 0, 999, T(tun, 'tob.addendum.crossbow.missileSpeed'), T(tun, 'tob.addendum.crossbow.missileSpread')]);
  if (enabled(SPEAR, tun)) rows.push([SPEAR, T(tun, 'tob.addendum.spear.reach'), Math.trunc(T(tun, 'tob.addendum.spear.cleave')), 0, 0, 0, 0, 0, 0]);
  if (enabled(CESTI, tun)) rows.push([CESTI, T(tun, 'tob.addendum.knuckles.reach'), Math.trunc(T(tun, 'tob.addendum.knuckles.cleave')), 0, 0, 0, 0, 0, 0]);
  return rows;
}
/** Weapon Widget's custom-sprite name for one of these: `<FILENAME>[_MAGIC]_<record>-<frame>[_<Metal>]`, `w_` ahead under
 *  DoubleScaleTextures (GetCustomWeaponFilename rva=5424 + GetWeaponTextureAtlas' name walk). */
export function spriteNames(templateIndex, { enchanted = false, record, frame, metalName = null, doubleScale = false }) {
  const c = ADDENDUM_CLASSES[templateIndex];
  if (!c) return [];
  const magic = enchanted && HAS_MAGIC_SHEET[templateIndex] ? '_MAGIC' : '';
  const plain = `${c.filename}${magic}_${record}-${frame}${metalName ? `_${metalName}` : ''}`;
  return doubleScale ? [`w_${plain}`, plain] : [plain];
}
