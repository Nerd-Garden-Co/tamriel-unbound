// @ts-check
// THE SHOP LAW of the order service, read off OrderService.dll's IL and restated on the
// port's own recipes: which shops take orders and for which families, how good a piece a shop can make (the mod's
// building-quality bands over the port's material tiers), the mod's days by piece and metal, and the set fee by tier
// (the owner's word) - "can an NPC make it" lives here; whether a HUMAN may is the crafting law's (recipeOpen).
import { BUILDING_TYPES } from '../../world/buildingNames.js';
import { recipeById, RECIPES } from '../recipeLaw.js';
import { commissionable } from '../writLaw.js';
import { materialOf } from '../professionLaw.js';
import { ORDER_TUNABLES as T } from './ordersTunables.js';
import TABLE from './tables/order_days.json' with { type: 'json' };

/** @typedef {import('../recipeLaw.js').Recipe} Recipe */
/** @typedef {{ id: string, buildingType: number, families: readonly string[], tiers: 'weapons'|'armour'|'clothing', caravan: string }} OrderShop */

export const ORDER_DAYS = /** @type {{ v: number, weapons: Record<string, number>, armour: Record<string, number> }} */ (/** @type {any} */ (TABLE).ORDER_DAYS);
/** The mod's three shops: the Weapon Smith's and the Armorer's RepairOrderWindow, the Clothing Store's TailorOrderWindow. */
export const ORDER_SHOPS = Object.freeze(/** @type {readonly OrderShop[]} */ ([
  Object.freeze({ id: 'weaponsmith', buildingType: BUILDING_TYPES.WeaponSmith, families: Object.freeze(['weapons', 'bows', 'staves']), tiers: 'weapons', caravan: 'caravan' }),
  Object.freeze({ id: 'armorer', buildingType: BUILDING_TYPES.Armorer, families: Object.freeze(['armour', 'leather']), tiers: 'armour', caravan: 'caravan' }),
  Object.freeze({ id: 'tailor', buildingType: BUILDING_TYPES.ClothingStore, families: Object.freeze(['clothing']), tiers: 'clothing', caravan: 'peddler' }),
]));
/** @param {unknown} buildingType */
export const orderShopOf = (buildingType) => ORDER_SHOPS.find((s) => s.buildingType === buildingType) ?? null;
export const orderShopById = (/** @type {unknown} */ id) => ORDER_SHOPS.find((s) => s.id === id) ?? null;

/** The mod's four cuts on the building's quality: 1 (q <= 3) .. 5 (q > 17). */
export function qualityBand(quality) {
  const q = Number.isFinite(quality) ? quality : 0;
  if (q <= T['orders.quality.band1']) return 1;
  if (q <= T['orders.quality.band2']) return 2;
  if (q <= T['orders.quality.band3']) return 3;
  if (q <= T['orders.quality.band4']) return 4;
  return 5;
}
/** The highest material tier a shop of this quality makes (the mod's metal count mapped onto INGOTS' tiers). */
export const maxTierAt = (/** @type {OrderShop} */ shop, /** @type {number} */ quality) => T[`orders.maxTier.${shop.tiers}.${qualityBand(quality)}`];

export const orderRecipeOf = (/** @type {unknown} */ id) => recipeById(id);
/** The piece's word for the days table: the plate's product; `chain-cuirass` and `leather-cuirass` are the cuirass. */
export const orderPieceOf = (/** @type {Recipe} */ r) => r.product.replace(/^(chain|leather)-/, '');
const metalIndexOf = (/** @type {Recipe} */ r) => (r.kind === 'weapon' || r.kind === 'plate' || r.kind === 'shield' ? r.material & 0xff : null);
/** The mod's days: a base by piece plus the metal's step, one at least; a garment its own day. */
export function npcDaysOf(/** @type {Recipe} */ r) {
  if (r.family === 'clothing') return Math.max(1, T['orders.days.clothing']);
  const table = r.family === 'armour' || r.family === 'leather' ? ORDER_DAYS.armour : ORDER_DAYS.weapons;
  const base = table[orderPieceOf(r)] ?? 0;
  const m = metalIndexOf(r);
  const step = m == null ? 0 : (T[`orders.days.materialStep.m${m}`] ?? 0);
  return Math.max(1, base + step);
}
export const materialTierOf = (/** @type {Recipe} */ r) => Math.max(1, Math.min(7, r.tier | 0));
/** The recipe's inputs as `{ key, n }` rows. */
export const inputsOf = (/** @type {Recipe} */ r) => r.inputs.map((i) => ({ key: i.key, n: i.n }));
export const inputWorth = (/** @type {string} */ key, /** @type {number} */ n) => (materialOf(key, () => null)?.value ?? 0) * n;
export const inputsWorth = (/** @type {Recipe} */ r) => r.inputs.reduce((sum, i) => sum + inputWorth(i.key, i.n), 0);
/** The set fee: the tier's gold, cut to the supplied share when the buyer brought the materials, else plus the inputs at the markup. */
export function npcFeeOf(/** @type {Recipe} */ r, supplied = false) {
  const tier = T[`orders.npc.fee.tier${materialTierOf(r)}`] ?? 0;
  if (supplied) return Math.round((tier * T['orders.npc.suppliedPct']) / 100);
  return tier + Math.round((inputsWorth(r) * T['orders.npc.materials.markupPct']) / 100);
}
/** The recipe's family is the shop's, the market lists it and nothing in it is unyielded, its tier within the shop's reach. */
export function npcCanMake({ recipe, buildingType, quality }) {
  const shop = orderShopOf(buildingType);
  const r = orderRecipeOf(recipe);
  if (!shop || !r) return false;
  return shop.families.includes(r.family) && commissionable(r.id) && materialTierOf(r) <= maxTierAt(shop, quality);
}
/** Every recipe a shop of this quality takes an order for, in the anvil's own order. */
export const orderRecipesFor = (/** @type {number} */ buildingType, /** @type {number} */ quality) => RECIPES.filter((r) => npcCanMake({ recipe: r.id, buildingType, quality }));

/** GetSkillFromWeapon: the mod's five groups by DFU weapon template. */
export function weaponGroupOf(/** @type {number} */ templateIndex) {
  const t = templateIndex | 0;
  if (t === 113 || t === 114 || t === 116 || t === 117) return 'Short Blades';
  if (t >= 118 && t <= 123) return 'Long Blades';
  if (t === 115 || (t >= 124 && t <= 126)) return 'Blunt Weapons';
  if (t === 127 || t === 128) return 'Axes';
  if (t === 129 || t === 130) return 'Missile Weapons';
  return 'none';
}
export const WEAPON_GROUPS = Object.freeze(['Short Blades', 'Long Blades', 'Axes', 'Blunt Weapons', 'Missile Weapons']);
export const GARMENT_SLOTS = Object.freeze(['chest', 'legs', 'feet', 'cloaks']);
/** The tailor's four lists over the port's garment names (the mod's MensChest/Legs/Feet/Cloaks enums). */
export function garmentSlotOf(/** @type {string} */ name) {
  const n = String(name).toLowerCase();
  if (n.includes('cloak')) return 'cloaks';
  if (/\b(shoes|boots|sandals)\b/.test(n)) return 'feet';
  if (/\b(pants|breeches|skirt|tights|loincloth)\b/.test(n)) return 'legs';
  return 'chest';
}
/** The first list the window offers at a shop: weapon groups, armour pieces, or the garment slots. */
export function orderGroupsFor(/** @type {number} */ buildingType, /** @type {number} */ quality) {
  const shop = orderShopOf(buildingType);
  const rows = orderRecipesFor(buildingType, quality);
  if (!shop) return [];
  if (shop.tiers === 'weapons') return WEAPON_GROUPS.filter((g) => rows.some((r) => weaponGroupOf(r.templateIndex) === g));
  if (shop.tiers === 'clothing') return GARMENT_SLOTS.filter((g) => rows.some((r) => garmentSlotOf(r.pattern) === g));
  return [...new Set(rows.map(orderPieceOf))];
}
/** The recipes of one group at a shop. */
export function orderRecipesInGroup(/** @type {number} */ buildingType, /** @type {number} */ quality, /** @type {string} */ group) {
  const shop = orderShopOf(buildingType);
  const rows = orderRecipesFor(buildingType, quality);
  if (!shop) return [];
  if (shop.tiers === 'weapons') return rows.filter((r) => weaponGroupOf(r.templateIndex) === group);
  if (shop.tiers === 'clothing') return rows.filter((r) => garmentSlotOf(r.pattern) === group);
  return rows.filter((r) => orderPieceOf(r) === group);
}
