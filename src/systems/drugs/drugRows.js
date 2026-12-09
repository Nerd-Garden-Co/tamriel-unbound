// THIEVES GUILD PIMPS AND PUSHERS 2.0 (Harbinger451, vendor/thieves-guild-pimps-and-pushers-items; the law
// off the DLL's IL, il/) - THE EIGHT DRUGS. ItemTemplates.json's rows 560-567 registered at import, each a custom
// item class (ThievesGuildPimpsAndPushersMain.InitMod, IL_2594: the six illegal ones in ItemGroups.Drugs, Tobacco and
// the Incense in UselessItems2 - the readme's 1.9 fix, so a pawnshop buys them), stackable, pictured by the mod's own
// archives 1560-1567. The use, the crime and the loot are drugLaw.js, drugCrime.js and drugLoot.js; the quests are
// vendor/thieves-guild-pimps-and-pushers.
import DRUG_TEMPLATES_JSON from '../../../vendor/thieves-guild-pimps-and-pushers-items/ItemTemplates.json' with { type: 'json' };
import { registerCustomTemplates, setItemFields, mintCondition } from '../item/itemTemplates.js';
import { modSettingIfDeclared } from '../modSettings.js';

export const DRUGS_VENDOR = 'thieves-guild-pimps-and-pushers-items';
// The mod's JSON rows carry no stack word, but every one of its item classes answers IsStackable true, and the item
// law, the Go tables generated from it and the Rust rows all read the row's word.
export const DRUG_TEMPLATES = Object.freeze(DRUG_TEMPLATES_JSON.map((t) => Object.freeze({ ...t, stackable: true })));
registerCustomTemplates(DRUG_TEMPLATES);

let _forced = null;
export const drugsOn = () => _forced ?? (modSettingIfDeclared(DRUGS_VENDOR, 'Enabled') === true);
export function _setDrugsForTests(on) { _forced = on == null ? null : !!on; }

export const DT = Object.freeze({ Indulcet: 560, Sursum: 561, QuaestoVil: 562, Aegrotat: 563, Skooma: 564, MoonSugar: 565, Tobacco: 566, IncenseOfMara: 567 });
export const DRUG_TEMPLATE_INDICES = Object.freeze([560, 561, 562, 563, 564, 565, 566, 567]);
/** RegisterCustomItem's groups: 0 (Drugs) for the six illegal ones, 9 (UselessItems2) for the two legal. */
export const ILLEGAL_DRUGS = Object.freeze([560, 561, 562, 563, 564, 565]);
export const LEGAL_DRUGS = Object.freeze([566, 567]);
export const isIllegalDrug = (templateIndex) => (templateIndex - 560) >>> 0 <= 5;
export const isDrugTemplate = (templateIndex) => (templateIndex - 560) >>> 0 <= 7;
export const drugGroupOf = (templateIndex) => (isIllegalDrug(templateIndex) ? 'Drugs' : 'UselessItems2');
export const isDrugItem = (item) => isDrugTemplate(item?.templateIndex);

/** GetCustomItemsForGroup's shares, while the switch is on. */
export const drugsCustomItemsForGroup = (group) => {
  if (!drugsOn()) return [];
  if (group === 'Drugs') return [...ILLEGAL_DRUGS];
  if (group === 'UselessItems2') return [...LEGAL_DRUGS];
  return [];
};

/** ItemBuilder.CreateItem(group, template): a drug, stackable (IsStackable true, every class). */
export const createDrugItem = (templateIndex, stackCount = 1) =>
  mintCondition(setItemFields({ group: drugGroupOf(templateIndex), templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount }));

export const DRUG_TEXTURE_ARCHIVES = Object.freeze([1560, 1561, 1562, 1563, 1564, 1565, 1566, 1567]);
export const drugTextureUrl = (archive) => new URL(`../../../vendor/thieves-guild-pimps-and-pushers-items/Textures/${archive}_0-0.png`, import.meta.url).href;
