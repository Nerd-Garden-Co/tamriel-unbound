// @ts-check
// CRAFT-C2 (CRAFTING-DESIGN.md 4): THE STATIONS - the five tiers a craft stands at (by hand, a town Hearth, a home
// Workshop, a Guild Forge, a Master's Workshop), each a WORLD RECORD with an owner, a tier, uses left and a fee. A
// station's tier CAPS the rung a craft may mint (`ceiling`) and widens the heat band (stations.js band_per_tier, read by
// heat.js); its build is paid in graded units (C1's `#g` keys - a Guild Forge wants Prime Dwarven), its rebuild a
// quarter of that, and its fee goes to the owner through the account service's escrow (S32). Every discipline keeps
// its skin (forge / retort / cauldron / workbench / hand) over the ONE record kind.
//
// PURE and a LEAF: its own table, the ladder (a leaf) and the grade law (a leaf). The service holds the records; this
// is the law both ends read them by.
import TABLE from './tables/craft_stations.json' with { type: 'json' };
import { CRAFTABLE_TIERS } from './ladder.js';
import { parseGradedKey } from './grades.js';

/** @typedef {{ tier: number, id: string, ceiling: string, fee?: number, fee_max?: number, uses?: number, town?: boolean, depth_to_build?: number, build?: readonly (readonly [string, number])[] }} StationTier */
/** @typedef {{ sid: string, station: string, tier: number, owner: string|null, fee: number, uses: number|null, built: number, where: string|null }} StationRecord */

/** @type {{ tiers: StationTier[], rebuild_share: number, band_per_tier: number, skins: Record<string, string> }} */
const T = /** @type {any} */ (TABLE.CRAFT_STATIONS);

/** The five, lowest first. */
export const STATION_TIERS = Object.freeze(T.tiers.map((s) => Object.freeze({ ...s, build: s.build ? Object.freeze(s.build.map((b) => Object.freeze(/** @type {[string, number]} */ ([String(b[0]), Number(b[1])])))) : undefined })));
export const STATION_IDS = Object.freeze(STATION_TIERS.map((s) => s.id));
/** The rebuild's share of the build (a quarter) and the band each tier widens the heat by. */
export const STATION_REBUILD_SHARE = T.rebuild_share;
export const STATION_BAND_PER_TIER = T.band_per_tier;
/** A discipline's skin over the one machine. */
export const STATION_SKINS = Object.freeze({ ...T.skins });
export const stationSkin = (/** @type {string} */ discipline) => STATION_SKINS[discipline] ?? 'hand';

/** A station tier's row by id, or null. */
export const stationOf = (/** @type {unknown} */ id) => (typeof id === 'string' ? STATION_TIERS.find((s) => s.id === id) ?? null : null);
/** A row by its tier number, or null. */
export const stationAtTier = (/** @type {number} */ tier) => STATION_TIERS.find((s) => s.tier === tier) ?? null;
export const stationTier = (/** @type {unknown} */ id) => stationOf(id)?.tier ?? -1;
/** The rung a station caps a craft at - by hand Rare, a Hearth Fine ... a Master's Workshop Exquisite. Null for no station. */
export const stationCeiling = (/** @type {unknown} */ id) => stationOf(id)?.ceiling ?? null;
/** The least station a rung needs: the first tier whose ceiling reaches it, or null for a word off the ladder. */
export function stationForRung(/** @type {unknown} */ rung) {
  const want = CRAFTABLE_TIERS.indexOf(/** @type {string} */ (rung));
  if (want < 0) return null;
  return STATION_TIERS.find((s) => CRAFTABLE_TIERS.indexOf(s.ceiling) >= want)?.id ?? null;
}
/** Whether a station is a BUILT one - a record with uses and an owner (hand and the town Hearth are nobody's). */
export const stationBuilt = (/** @type {unknown} */ id) => (stationOf(id)?.uses ?? 0) > 0;
/** What a build spends: `[[gradedKey, n]]` - or null for a tier nobody builds. */
export const stationBuildCost = (/** @type {unknown} */ id) => stationOf(id)?.build ?? null;
/** What a rebuild at `uses = 0` spends: a quarter of the build, each unit rounded up. */
export const stationRebuildCost = (/** @type {unknown} */ id) => stationBuildCost(id)?.map(([k, n]) => /** @type {[string, number]} */ ([k, Math.max(1, Math.ceil(n * STATION_REBUILD_SHARE))])) ?? null;
/** The most a fee may be: a Hearth's is fixed, a built one's its owner's up to `fee_max`, a hand's nothing. */
export const stationFeeMax = (/** @type {unknown} */ id) => { const s = stationOf(id); return s ? (s.fee ?? s.fee_max ?? 0) : 0; };
/** Whether a fee is one a station may ask (the Hearth's exactly its own). */
export function stationFeeOk(/** @type {unknown} */ id, /** @type {unknown} */ fee) {
  const s = stationOf(id);
  if (!s || !Number.isSafeInteger(fee) || /** @type {number} */ (fee) < 0) return false;
  return s.fee != null ? fee === s.fee : /** @type {number} */ (fee) <= (s.fee_max ?? 0);
}
/**
 * Whether a maker may BUILD a station: a buildable tier, the maker's depth at the tier's bar (a Master's Workshop asks
 * 250, section 5 - C3's tally), and every unit of the build held at its grade or better (a Prime stone stands in for a
 * Choice one: `held(key)` answers the units at a graded key, and a build's row counts every grade at or above its own).
 * Null when it may; else the refusal word and what is short.
 * @param {{ station: unknown, depth?: number, held?: (key: string) => number }} ask
 * @returns {{ error: string, short?: [string, number][] }|null}
 */
export function stationBuildCheck({ station, depth = 0, held = () => 0 }) {
  const s = stationOf(station);
  if (!s || !s.build) return { error: 'station-tier' };
  if ((s.depth_to_build ?? 0) > (Number.isFinite(depth) ? depth : 0)) return { error: 'station-depth' };
  const short = s.build.filter(([key, n]) => heldAtOrAbove(held, key) < n);
  return short.length ? { error: 'station-build-short', short: short.map(([k, n]) => [k, n - heldAtOrAbove(held, k)]) } : null;
}
/** The units held at a graded key's grade OR ABOVE: a build asking Choice stone takes Prime stone too (the better unit
 *  is never refused), the bare key counting as Plain. */
export function heldAtOrAbove(/** @type {(key: string) => number} */ held, /** @type {string} */ key) {
  const p = parseGradedKey(key);
  if (!p) return 0;
  let n = 0;
  for (let g = p.grade; g <= 4; g++) n += Math.max(0, held(g === 1 ? p.key : `${p.key}#${g}`) | 0);
  return n;
}
/** A fresh record: a built station at full uses, or a Hearth/hand (no uses, no owner, the town's fee). */
export function newStation(/** @type {{ sid: string, station: string, owner?: string|null, fee?: number, built?: number, where?: string|null }} */ { sid, station, owner = null, fee = 0, built = 0, where = null }) {
  const s = stationOf(station);
  if (!s) return null;
  return /** @type {StationRecord} */ ({ sid, station: s.id, tier: s.tier, owner: stationBuilt(s.id) ? owner : null, fee: s.fee ?? (stationFeeOk(s.id, fee) ? fee : 0), uses: s.uses ?? null, built, where });
}
/** Whether a record may be used now: a built station with a use left; a hand or a Hearth always. */
export const stationUsable = (/** @type {StationRecord|null} */ rec) => !!rec && (rec.uses == null || rec.uses > 0);
/** One use taken off a record - a new record, never the old one changed - or null when it is spent. */
export function stationUse(/** @type {StationRecord|null} */ rec) {
  if (!stationUsable(rec)) return null;
  const r = /** @type {StationRecord} */ (rec);
  return r.uses == null ? { ...r } : { ...r, uses: r.uses - 1 };
}
/** A record rebuilt: its uses full again, at the rebuild's cost (paid elsewhere); null for one not spent or not built. */
export function stationRebuild(/** @type {StationRecord|null} */ rec, /** @type {number} */ now = 0) {
  if (!rec || rec.uses == null || rec.uses > 0) return null;
  const s = stationOf(rec.station);
  return s?.uses ? { ...rec, uses: s.uses, built: now } : null;
}
/** The owner's fee set anew (a built station's alone, within its tier's most), or null. */
export const stationSetFee = (/** @type {StationRecord|null} */ rec, /** @type {number} */ fee) => (rec && stationBuilt(rec.station) && stationFeeOk(rec.station, fee) ? { ...rec, fee } : null);
/** The ledger row a use writes - the user's fee to the owner's escrow (S32); none for a free or ownerless station. */
export const stationFeeEntry = (/** @type {StationRecord} */ rec, /** @type {string} */ user, /** @type {number} */ at) =>
  (rec.owner && rec.fee > 0 ? Object.freeze({ sid: rec.sid, owner: rec.owner, user, fee: rec.fee, at }) : null);
