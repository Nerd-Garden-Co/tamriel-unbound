// @ts-check
// ER-7 (design "Horse sales", "Coverings and leases", "Stud fees"): a price set by pedigree, record and tested
// Potential - an untested horse sells on the owner's word; the welfare record and age take their cut. A proven mare or
// a Master's season is leased; the registry takes its cut of a settled stud fee and of a sale's new certificate.
// Sales, leases and transfers are the server's rows; the welfare record travels with the horse (ER-3's public page).
import { tune } from './circuitTunables.js';
import { TIERS } from './formats.js';
import { STATS } from './horseStats.js';

/** @typedef {{ lineIndex?: number, completions?: Readonly<Record<string, number>>, wins?: number, bestConditions?: number, testedPotential?: Readonly<Record<string, number>>|null, welfarePoints?: number, ageYears?: number }} SaleFacts */
/** The price. @param {SaleFacts} h */
export function salePrice(h) {
  let gold = tune('endurance.market.SALE_BASE_GOLD') + Math.max(0, h.lineIndex ?? 0) * tune('endurance.market.SALE_PER_INDEX');
  for (const t of TIERS) gold += Math.max(0, h.completions?.[t] ?? 0) * tune(`endurance.market.SALE_PER_TIER_COMPLETION.${t}`);
  gold += Math.max(0, h.wins ?? 0) * tune('endurance.market.SALE_PER_WIN') + Math.max(0, h.bestConditions ?? 0) * tune('endurance.market.SALE_PER_BC');
  const tested = h.testedPotential != null;
  if (tested) {
    const mean = STATS.reduce((s, k) => s + (h.testedPotential?.[k] ?? 0), 0) / STATS.length;
    gold += Math.max(0, mean - tune('endurance.market.SALE_POTENTIAL_PIVOT')) * tune('endurance.market.SALE_PER_POTENTIAL_PT');
  } else gold *= tune('endurance.market.UNTESTED_MULT');
  gold -= Math.max(0, h.welfarePoints ?? 0) * tune('endurance.market.WELFARE_PER_PT');
  const past = Math.max(0, (h.ageYears ?? 0) - tune('endurance.market.AGE_PRIME_TO'));
  gold *= Math.max(tune('endurance.market.AGE_FLOOR_MULT'), 1 - past * tune('endurance.market.AGE_DISCOUNT_PER_YEAR'));
  return Math.max(0, Math.floor(gold));
}
/** A sale: the buyer pays the price, the registry its cut for the new certificate; the welfare record and the brand's re-marking go with the horse. */
export function saleSettle(price, { seller, buyer }) {
  const cut = Math.floor(Math.max(0, price) * tune('endurance.market.SALE_REGISTRY_CUT'));
  return Object.freeze({ seller, buyer, price, toSeller: price - cut, registryCut: cut, carries: Object.freeze(['welfare-record', 'pedigree-certificate', 'brand-remark']) });
}
/** A lease: a proven mare for weeks at a share of her price (the foal the lessee's), or a Master's season at a share of his season's fees. */
export function leaseTerms(l) {
  const weeks = Math.floor(l.weeks ?? 0);
  if (weeks < tune('endurance.market.LEASE_MIN_WEEKS') || weeks > tune('endurance.market.LEASE_MAX_WEEKS')) return { ok: false, why: 'weeks', lease: null };
  if (l.kind === 'mare') {
    return { ok: true, why: null, lease: Object.freeze({ kind: 'mare', weeks, fee: Math.floor(Math.max(0, l.price ?? 0) * tune('endurance.market.LEASE_MARE_SHARE')), foalTo: 'lessee' }) };
  }
  if (l.kind === 'season') {
    return { ok: true, why: null, lease: Object.freeze({ kind: 'season', weeks, fee: Math.floor(Math.max(0, l.covers ?? 0) * Math.max(0, l.studFee ?? 0) * tune('endurance.market.LEASE_SEASON_SHARE')), feesTo: 'lessee' }) };
  }
  return { ok: false, why: 'kind', lease: null };
}
/** A stud fee settled out of escrow (ER-3's escrowSettle): the registry's cut off the stallion's share. */
export function studSettlement({ toStallion = 0, toMare = 0 }) {
  const cut = Math.floor(Math.max(0, toStallion) * tune('endurance.market.STUD_REGISTRY_CUT'));
  return Object.freeze({ toStallion: Math.max(0, toStallion) - cut, toMare: Math.max(0, toMare), registryCut: cut });
}
