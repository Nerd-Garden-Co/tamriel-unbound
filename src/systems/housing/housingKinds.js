// @ts-check
// HOUSE-BAY (HOUSING-DESIGN.md 3, 4.1, 12): THE VOCABULARY AND THE KIND TABLE - tenures, classes, the kinds and where
// each may stand (a town's kinds on deeds and plots, the wilderness kinds placed freely with clearances; keeps guild-only).
// A row flips by data: the placing law and the caps read this table and nothing else.
import { HOUSING_TUNABLES as T, housingPriceOf } from './housingTunables.js';
import { rulesetRows } from '../rulesetRows.js';   // every caller quotes or charges the deed: the online ruleset's price row by default

export const HOUSE_TENURES = Object.freeze(['deed', 'plot', 'freehold', 'lease']);
export const HOUSE_CLASSES = Object.freeze(['small', 'medium', 'large', 'hall', 'keep']);
export const HOUSE_KIND_LIST = Object.freeze(['townhouse', 'shop', 'workshop', 'hall', 'cottage', 'homestead', 'farm', 'cabin', 'camp', 'tower', 'keep', 'cabin_ship']);
/** `classes` the size classes the kind's shells come in; `tenures` how it may be held; `guild` whether a guild alone holds it; `house` whether it counts against the houses cap; `units` plot units when on a plot. */
export const HOUSE_KINDS = Object.freeze({
  townhouse: Object.freeze({ classes: ['small', 'medium', 'large'], tenures: ['deed'], guild: false, house: true, units: 0 }),
  shop: Object.freeze({ classes: ['small', 'medium'], tenures: ['deed', 'plot'], guild: false, house: true, units: 1 }),
  workshop: Object.freeze({ classes: ['small', 'medium'], tenures: ['deed', 'plot'], guild: false, house: true, units: 1 }),
  hall: Object.freeze({ classes: ['hall'], tenures: ['deed', 'plot'], guild: true, house: false, units: 4 }),
  cottage: Object.freeze({ classes: ['small', 'medium'], tenures: ['plot', 'freehold'], guild: false, house: true, units: 1 }),
  homestead: Object.freeze({ classes: ['small', 'medium'], tenures: ['plot', 'freehold'], guild: false, house: true, units: 1 }),
  farm: Object.freeze({ classes: ['medium', 'large'], tenures: ['plot', 'freehold'], guild: false, house: true, units: 2 }),
  cabin: Object.freeze({ classes: ['small'], tenures: ['freehold'], guild: false, house: true, units: 0 }),
  camp: Object.freeze({ classes: ['small'], tenures: ['freehold'], guild: false, house: false, units: 0 }),
  tower: Object.freeze({ classes: ['medium'], tenures: ['freehold', 'plot'], guild: false, house: true, units: 4 }),
  keep: Object.freeze({ classes: ['keep'], tenures: ['plot', 'freehold'], guild: true, house: false, units: 4 }),
  cabin_ship: Object.freeze({ classes: ['small'], tenures: [], guild: false, house: false, units: 0 }),
});
/** The kinds that may be placed in the open (a `freehold` row) and the kinds that stand on a plot. */
export const FREE_KINDS = Object.freeze(HOUSE_KIND_LIST.filter((k) => HOUSE_KINDS[k].tenures.includes('freehold')));
export const PLOT_KINDS = Object.freeze(HOUSE_KIND_LIST.filter((k) => HOUSE_KINDS[k].tenures.includes('plot')));

export const houseKindOk = (k) => typeof k === 'string' && Object.hasOwn(HOUSE_KINDS, k);
export const houseClassOk = (c) => typeof c === 'string' && HOUSE_CLASSES.includes(c);
export const houseTenureOk = (t) => typeof t === 'string' && HOUSE_TENURES.includes(t);
/** Whether the kind may be held that way. */
export const kindAllows = (kind, tenure) => houseKindOk(kind) && HOUSE_KINDS[kind].tenures.includes(tenure);
/** Whether a shell of that class may be the kind. */
export const kindClassOk = (kind, cls) => houseKindOk(kind) && HOUSE_KINDS[kind].classes.includes(cls);
/** Whether a standing house of the kind counts against the character's houses (a camp, a hall, a keep never do). */
export const kindCountsAsHouse = (kind) => houseKindOk(kind) && (HOUSE_KINDS[kind].house || (kind === 'camp' && T['housing.camp.counts'] === 1));
/** THE CLASS of a footprint in square metres: the lines of housing.class.m2.*, a keep past the hall line; 0 or less is small. */
export function houseClassOf(m2) {
  const n = Number.isFinite(m2) ? m2 : 0;
  if (n <= T['housing.class.m2.small']) return 'small';
  if (n <= T['housing.class.m2.medium']) return 'medium';
  if (n <= T['housing.class.m2.large']) return 'large';
  if (n <= T['housing.class.m2.hall']) return 'hall';
  return 'keep';
}
/** The deed of kind's price at a town's bank (0 for a kind nobody buys a deed of). */
export const deedPriceOf = (kind, tunables = rulesetRows()) => (houseKindOk(kind) ? housingPriceOf(`housing.deed.price.${kind}`, tunables) ?? 0 : 0);
/** A structure's hp at its tier (1..3), by class; 0 outside the table. */
export const houseHpOf = (cls, tier) => (houseClassOk(cls) && Number.isSafeInteger(tier) && tier >= 1 && tier <= 3 ? T[`housing.hp.${cls}.t${tier}`] : 0);
/** What repairing `missingPct` of a structure's hp costs in materials, as a share of its build cost (housing.repair.matPct a full repair). */
export const repairCostOf = (buildCost, missingPct) => (Number.isFinite(buildCost) && buildCost > 0 && Number.isFinite(missingPct) && missingPct > 0
  ? Math.ceil(buildCost * T['housing.repair.matPct'] / 100 * Math.min(100, missingPct) / 100) : 0);
