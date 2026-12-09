// @ts-check
// ONE GOODS UNIVERSE for the merchant layer, read-only over the laws that own the
// things themselves - the exchange's GOODS (tradeGoods.js), the Wanderfall ware families (shopStock's own keys, sold as
// the shop's pieces, never by the cask), the professions' materials (the Stores' keyed units, net/professionLaw.js) and
// the ship's provisions (v2/crewFood.js rations, navalStores.js the carpenter's stores). Each entry carries its sea row:
// class, bulk (kg a unit in the hold), spoilage (a share lost a game day), lawful, home (the crowns that make it).
import { GOODS, CROWN_TRADE, standOf } from '../naval/tradeGoods.js';
import { STORES_ROW } from '../naval/navalStores.js';
import { RATION_PRICE, RATION_FEEDS } from '../naval/v2/crewFood.js';
import { materialOf, MINED_KEYS, FOOD_KEYS } from '../../net/professionLaw.js';
import { SEA_TRADE_TUNABLES as T } from './seaTradeTunables.js';

export const GOOD_CLASS = Object.freeze({ cargo: 'cargo', ware: 'ware', material: 'material', provision: 'provision' });
export const WARE_FAMILIES = Object.freeze(['general', 'clothing', 'weapons', 'armor', 'potions', 'ingredients', 'stolen']);
export const WARE_LABELS = Object.freeze({ general: 'General goods', clothing: 'Clothing', weapons: 'Weapons', armor: 'Armour', potions: 'Potions', ingredients: 'Ingredients', stolen: 'Stolen goods' });
export const CONTRABAND = Object.freeze(['stolen']);
/** A share of the units lost a game day in the hold; a good not named keeps. */
export const CARGO_SPOILAGE = Object.freeze({ grain: 0.02, spice: 0.01 });
export const MATERIAL_SPOILAGE = Object.freeze({ food: 0.05 });
export const STORES_ID = 'stores';
export const RATIONS_ID = 'rations';
export const ETHER_HOME = 'ether';

const crownsMaking = (id) => Object.keys(CROWN_TRADE).filter((c) => CROWN_TRADE[c].makes.includes(id));
const row = (o) => Object.freeze({ ...o, home: Object.freeze([...o.home]) });

function cargoRows() {
  return GOODS.map((g) => row({
    id: g.id, cls: GOOD_CLASS.cargo, name: g.name, unit: g.unit, units: g.units, base: g.base, kg: g.kg, bulk: g.kg,
    spoilage: CARGO_SPOILAGE[g.id] ?? 0, lawful: true, home: g.ether ? [ETHER_HOME] : crownsMaking(g.id),
  }));
}
function wareRows() {
  return WARE_FAMILIES.map((f) => row({
    id: f, cls: GOOD_CLASS.ware, name: WARE_LABELS[f], unit: 'lot', units: 'lots', base: null, kg: T['seaTrade.goods.wareBulkKg'],
    bulk: T['seaTrade.goods.wareBulkKg'], spoilage: 0, lawful: !CONTRABAND.includes(f), home: [],
  }));
}
function materialRows() {
  const stores = row({
    id: STORES_ID, cls: GOOD_CLASS.material, name: STORES_ROW.name, unit: 'crate', units: 'crates', base: STORES_ROW.basePrice,
    kg: STORES_ROW.baseWeight, bulk: STORES_ROW.baseWeight, spoilage: 0, lawful: true, home: [],
  });
  const keyed = [...MINED_KEYS, ...FOOD_KEYS].map((key) => {
    const m = materialOf(key, () => null);
    if (!m) return null;
    return row({
      id: key, cls: GOOD_CLASS.material, name: key, unit: 'unit', units: 'units', base: m.value, kg: T['seaTrade.goods.materialKg'],
      bulk: T['seaTrade.goods.materialKg'], spoilage: MATERIAL_SPOILAGE[m.family] ?? 0, lawful: true, home: [], family: m.family, tier: m.tier,
    });
  }).filter(Boolean);
  return [stores, ...keyed];
}
function provisionRows() {
  return [row({
    id: RATIONS_ID, cls: GOOD_CLASS.provision, name: 'Rations', unit: 'ration', units: 'rations', base: RATION_PRICE,
    kg: T['seaTrade.goods.rationKg'], bulk: T['seaTrade.goods.rationKg'], spoilage: 0, lawful: true, home: [], feeds: RATION_FEEDS,
  })];
}

let _all = null;
/** The universe, in class order: cargo, ware, material, provision. Built once. */
export function seaGoods() {
  if (!_all) _all = Object.freeze([...cargoRows(), ...wareRows(), ...materialRows(), ...provisionRows()]);
  return _all;
}
export const seaGoodById = (id) => seaGoods().find((g) => g.id === id) ?? null;
export const goodsOfClass = (cls) => seaGoods().filter((g) => g.cls === cls);
export const isContraband = (id) => { const g = seaGoodById(id); return !!g && !g.lawful; };
export const homePortsOf = (id) => seaGoodById(id)?.home ?? [];
/** Whether a port's exchange makes a cargo good (the exchange's own stand); a ware, material or provision is made nowhere. */
export const madeAt = (port, id) => seaGoodById(id)?.cls === GOOD_CLASS.cargo && standOf(port, id) === 'makes';

/** A cargo manifest `{ id: units }` weighed (kg) by each good's bulk; an unknown good weighs nothing. */
export function cargoBulkKg(cargo) {
  let kg = 0;
  for (const [id, n] of Object.entries(cargo ?? {})) kg += (seaGoodById(id)?.bulk ?? 0) * Math.max(0, Number(n) || 0);
  return kg;
}
/** The manifest after `days` in the hold: each good keeps (1 - spoilage)^days of its units, rounded up so a lot never
 *  rots to nothing in a day. Off, or no days, the manifest as it is. Answers a new object. */
export function spoilCargo(cargo, days, on = true) {
  const out = {};
  for (const [id, n] of Object.entries(cargo ?? {})) {
    const units = Math.max(0, Math.floor(Number(n) || 0));
    const s = on ? (seaGoodById(id)?.spoilage ?? 0) : 0;
    out[id] = !(days > 0) || s <= 0 || units === 0 ? units : Math.ceil(units * Math.pow(1 - s, days));
  }
  return out;
}
