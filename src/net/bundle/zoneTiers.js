// @ts-check
// BUNDLE-B1-1 (design bundle spec 02 section 2.1; owner Q7 2026-11-29: the Wild stays the Lawless tier, the Scar is
// Redwater March; Q9: a Bay-side worlddata pack row, never past the Bay): the six zone tiers, the per-region policy
// table and its version, and the signage words a HUD chip shows. The settlement-street arm is zoneSafe.js's law
// (every city, town and village is a Sanctuary); the Wild's region is wildZone.js's. A leaf: the text core alone.
import { t } from '../../systems/textManager.js';
import { WILD_REGION } from '../../systems/wild/wildZone.js';
import { REGION_NAMES } from '../../formats/mapsTables.js';

/** The tiers, the spec's order (2.1). */
export const ZONE_TIERS = Object.freeze(['sanctuary', 'civilized', 'borderlands', 'scar', 'lawless', 'oblivion']);
/** The policy table's version: every verdict and every signage carries it, so a stale client is told apart. */
export const ZONE_POLICY_VERSION = 1;

/**
 * The matrix (2.1): what an unprovoked blow is, which lawful grounds stand, what a death risks, and whether a fall is
 * a knockdown (no death event) or lethal.
 * @typedef {{ tier: string, nonconsensual: 'denied'|'criminal'|'open', lawful: readonly string[], cargoAtRisk: boolean, shardsAtRisk: boolean, knockdown: boolean }} ZonePolicy
 * @type {readonly ZonePolicy[]}
 */
export const ZONE_MATRIX = Object.freeze([
  Object.freeze({ tier: 'sanctuary', nonconsensual: 'denied', lawful: Object.freeze(['duel']), cargoAtRisk: false, shardsAtRisk: false, knockdown: true }),
  Object.freeze({ tier: 'civilized', nonconsensual: 'criminal', lawful: Object.freeze(['war', 'warrant', 'duel']), cargoAtRisk: false, shardsAtRisk: false, knockdown: true }),
  Object.freeze({ tier: 'borderlands', nonconsensual: 'criminal', lawful: Object.freeze(['war', 'optin']), cargoAtRisk: true, shardsAtRisk: false, knockdown: true }),
  Object.freeze({ tier: 'scar', nonconsensual: 'denied', lawful: Object.freeze(['campaign', 'war']), cargoAtRisk: true, shardsAtRisk: true, knockdown: false }),
  Object.freeze({ tier: 'lawless', nonconsensual: 'open', lawful: Object.freeze(['any']), cargoAtRisk: true, shardsAtRisk: false, knockdown: false }),
  Object.freeze({ tier: 'oblivion', nonconsensual: 'open', lawful: Object.freeze(['any']), cargoAtRisk: true, shardsAtRisk: true, knockdown: false }),
]);

/** @param {string} tier */
export function zonePolicyOf(tier) {
  const row = ZONE_MATRIX.find((r) => r.tier === tier);
  if (!row) throw new Error(`zone tier ${tier}`);
  return row;
}

/**
 * REDWATER MARCH, the Scar (Q7/Q9): a region slot past the Bay's 62 rows, served as a worlddata pack row whose
 * pixels and places are placeholder content until B2-4 lays the March down; its tier stands now so the resolver, the
 * signage and the policy version know it.
 */
export const REDWATER_MARCH = Object.freeze({
  region: REGION_NAMES.length,
  name: 'Redwater March',
  tier: 'scar',
  pack: 'redwater-march',
  baySide: true,
  placeholder: true,
});

/** The per-region policy rows: every Bay region is Civilized but the Wild (Lawless) and the March (Scar). A region past
 *  the Bay is held with its land (tamriel-*), so no row stands for it. */
export const REGION_TIER_ROWS = Object.freeze(
  Object.fromEntries([
    ...REGION_NAMES.map((_, i) => [i, i === WILD_REGION ? 'lawless' : 'civilized']),
    [REDWATER_MARCH.region, REDWATER_MARCH.tier],
  ]),
);

/** The tier a region's open ground stands in; an unknown region is Civilized (the law's safe default). @param {number} regionIndex */
export const tierOfRegion = (regionIndex) => REGION_TIER_ROWS[regionIndex] ?? 'civilized';

/**
 * The tier a body stands in: a settlement's streets are a Sanctuary whatever the region (zoneSafe.js), a dungeon or a
 * building keeps its region's tier, the open ground is the region's.
 * @param {{ regionIndex: number, settled?: boolean }} where
 */
export const tierAt = ({ regionIndex, settled = false }) => (settled ? 'sanctuary' : tierOfRegion(regionIndex));

/** The signage: the chip and its tip per tier (L10N4: read when shown). */
export const ZONE_SIGNAGE = Object.freeze({
  sanctuary: Object.freeze({ get chip() { return t('zone.tier.sanctuary.chip', 'Sanctuary'); }, get tip() { return t('zone.tier.sanctuary.tip', 'No player can attack another here.'); } }),
  civilized: Object.freeze({ get chip() { return t('zone.tier.civilized.chip', 'Civilized'); }, get tip() { return t('zone.tier.civilized.tip', 'An unprovoked attack on another player is a crime here; wars, warrants and duels are lawful.'); } }),
  borderlands: Object.freeze({ get chip() { return t('zone.tier.borderlands.chip', 'Borderlands'); }, get tip() { return t('zone.tier.borderlands.tip', 'Cargo is at risk here; wars and those who opted in fight lawfully.'); } }),
  scar: Object.freeze({ get chip() { return t('zone.tier.scar.chip', 'The Scar'); }, get tip() { return t('zone.tier.scar.tip', 'Only enrolled campaign sides may fight here; cargo and shards are at risk.'); } }),
  lawless: Object.freeze({ get chip() { return t('zone.tier.lawless.chip', 'Lawless'); }, get tip() { return t('zone.tier.lawless.tip', 'Anyone may attack anyone here; cargo is at risk.'); } }),
  oblivion: Object.freeze({ get chip() { return t('zone.tier.oblivion.chip', 'Oblivion'); }, get tip() { return t('zone.tier.oblivion.tip', 'Anyone may attack anyone here; cargo and shards are at risk.'); } }),
});

/** The signage a HUD chip shows for a tier, with the policy version it stands under. @param {string} tier */
export const zoneSignage = (tier) => ({ tier, chip: ZONE_SIGNAGE[tier].chip, tip: ZONE_SIGNAGE[tier].tip, version: ZONE_POLICY_VERSION });
