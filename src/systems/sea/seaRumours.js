// @ts-check
// SHORTAGES - a place whose unmet share crosses the line raises a RUMOUR in its
// region's talk (an entry of the rumour mill, `sea.rumour.<placeType>.<n>` rows) and posts a STANDING-SUPPLY contract, a
// `kind supply` row of GUILD-SEA-A's contract law (its state machine and pay split called, never redefined). The shortage
// STORYLINE (vendor/tuo-shortage) is the advertisement; the sale is the act that finishes its step.
import { tDynamic, tDeclare } from '../textManager.js';   // tDeclare - the rows' English declared at the table, for the catalog
import { RUMOR_TYPE } from '../rumorMill.js';
import { SEA_STATE, SEA_CONTRACT_TUNABLES as CT, seaTransition, seaVerdictPays } from '../../net/sea/seaContractLaw.js';
import { seaGoodById } from './seaGoods.js';
import { needRowOf, curveOf, tradeTables } from './placeNeeds.js';
import { unmetShareOf, priceAt } from './demand.js';
import { SEA_DEMAND_TUNABLES as T } from './demandTunables.js';

export const SUPPLY_KIND = 'supply';
export const RUMOUR_TAG = 'sea-shortage';
/** The one placeholder line a place type ships with; the handoff writes three per type. */
const RUMOUR_EN = Object.freeze({
  city: tDeclare('sea.rumour.city.1', '{place} is short of {good} - the provisioner pays well this week.'),
  castle: tDeclare('sea.rumour.castle.1', '{place} is short of {good} - a fortune for the captain who brings it.'),
  fort: tDeclare('sea.rumour.fort.1', 'The garrison at {place} wants {good}. The quartermaster pays in silver.'),
  temple: tDeclare('sea.rumour.temple.1', 'The brothers at {place} are short of {good}.'),
  mine: tDeclare('sea.rumour.mine.1', 'The mine at {place} is short of {good} - they dig no deeper without it.'),
  farm: tDeclare('sea.rumour.farm.1', 'The farms at {place} want {good} this season.'),
  port: tDeclare('sea.rumour.port.1', 'The quay at {place} is short of {good}.'),
  lighthouse: tDeclare('sea.rumour.lighthouse.1', 'The keeper at {place} is short of {good}.'),
});
const rumourEn = (placeType) => RUMOUR_EN[placeType] ?? RUMOUR_EN[placeType.split(':')[0]] ?? '{place} is short of {good}.';

/** The needs past the line, shortest first: `{ good, share, need, stock }`. */
export function shortagesOf(rows, threshold = T['seaDemand.rumour.threshold']) {
  return rows.map((r) => ({ good: r.good, share: unmetShareOf(r.need, r.stock), need: r.need, stock: r.stock })).filter((s) => s.share >= threshold).sort((a, b) => b.share - a.share || a.good.localeCompare(b.good));
}
/** A rumour's words: the place type's row `sea.rumour.<placeType>.<n>` with the place and the good in it. */
export function rumourOf({ placeType, placeName, good, n = 1 }) {
  const key = `sea.rumour.${placeType}.${n}`;
  return { key, text: tDynamic(key, rumourEn(placeType), { place: placeName, good: seaGoodById(good)?.name ?? good }) };
}
/** The rumours a place raises today: one a shortage, each with the mill's entry (CommonRumor in the region, spoken not
 *  posted, a week's life, tagged so the next settle can take the stale ones back). */
export function shortageRumours({ placeKey, placeName, placeType, rows, regionId = -1, nowMinutes = 0, threshold = T['seaDemand.rumour.threshold'] }) {
  return shortagesOf(rows, threshold).map((s, i) => {
    const r = rumourOf({ placeType, placeName, good: s.good, n: 1 });
    return { place: placeKey, good: s.good, share: s.share, key: r.key, text: r.text, entry: { rumorType: RUMOR_TYPE.CommonRumor, listRumorVariants: [[{ formatting: 'Text', text: r.text, x: 0, y: 0 }]], questID: 0, timeLimit: nowMinutes + T['seaDemand.rumour.ttlMinutes'], faction1: 0, faction2: 0, regionID: regionId, type: 0, flags: 8, textID: 0, [RUMOUR_TAG]: `${placeKey}:${s.good}:${i}` } };
  });
}
/** The place's shortage rumours set in a mill: the old ones out, today's in. Answers how many stand. */
export function setShortageRumours(mill, placeKey, rumours) {
  if (!mill) return 0;
  mill.listRumorMill = mill.listRumorMill.filter((e) => !(typeof e?.[RUMOUR_TAG] === 'string' && e[RUMOUR_TAG].startsWith(`${placeKey}:`)));
  for (const r of rumours) mill.listRumorMill.push(r.entry);
  return rumours.length;
}

/**
 * THE STANDING-SUPPLY CONTRACT a shortage posts (2b.2, 2b.4): a `kind supply` row in the contract law's shape - the place
 * the poster, flat pay (the day's price a unit times the units asked, escrowed by the place), no collateral, a term in
 * days; the state law and the pay split are A's. Null where nothing is short.
 */
export function supplyContractOf({ placeKey, placeType, good, row, nowS, season = 'Fall', events = [], tables = tradeTables(), threshold = T['seaDemand.rumour.threshold'] }) {
  const need = needRowOf(placeType, good, tables);
  if (!need) return null;
  const share = unmetShareOf(row.need, row.stock);
  if (share < threshold) return null;
  const units = Math.max(1, Math.floor((row.need - row.stock) * T['seaDemand.contract.share']));
  const p = priceAt({ need: row.need, stock: row.stock, base: need.base, curve: curveOf(need.curve, tables), good, season, events, tables });
  const pay = p.each * units;
  const days = T['seaDemand.contract.days'];
  return { kind: SUPPLY_KIND, poster_kind: 'place', poster_id: placeKey, convoy_id: null, post: null, terms: { pay: 'flat', pay_flat: pay, days, good, units, each: p.each }, escrow: pay, collateral: 0, accept_by: nowS + CT['seaContract.accept.s'], complete_by: nowS + days * 86_400, state: SEA_STATE.posted, posted_at: nowS };
}
/** The next state for an act on a supply contract - the contract law's own machine. */
export const supplyContractStep = (c, act) => seaTransition(c?.state, act);
/** A delivery that discharges the contract: the holder's sale at the place of the good, the units asked or more. */
export const supplyDeliveredOk = (c, sale, placeKey) => !!c && c.kind === SUPPLY_KIND && (c.state === SEA_STATE.accepted || c.state === SEA_STATE.underway) && sale?.good === c.terms.good && (sale?.units ?? 0) >= c.terms.units && placeKey === c.poster_id;
/** The statements of a supply verdict: A's seaVerdictPays over the row (done pays the holder less the tax; the rest refunds the place). */
export const supplyVerdictPays = (c, verdict, o = {}) => seaVerdictPays(c, verdict, { port: c.poster_id, ...o });

/** The storyline's numbers: the shortage line pays the contract's gold for the units asked (the sheet's standard pay). */
export const shortageLineOf = (c, placeName) => (c ? { place: placeName, good: seaGoodById(c.terms.good)?.name ?? c.terms.good, units: c.terms.units, gold: c.terms.pay_flat } : null);
