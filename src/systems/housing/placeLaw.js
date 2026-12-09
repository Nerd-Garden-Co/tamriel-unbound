// @ts-check
// HOUSE-BAY (HOUSING-DESIGN.md 4.3, 4.5): THE PLACING LAW - a freehold (or a camp) placed in the open with the deed of
// kind in hand, every rule judged at once (MO2's preview: the ghost red when ANY rule refuses, the word of each) and the
// first refusal the service's answer. Pure over what the client measured (the pixel's nature, slope, water - the
// service bundles no ARENA2, as the yard's lot is trusted today) and what the service counts (the pixel's structures,
// the day's placements, the failures, the holds). Nothing here moves gold or writes a row.
import { HOUSING_TUNABLES as T } from './housingTunables.js';
import { HOUSE_KINDS, houseKindOk, houseClassOk, kindAllows, kindClassOk } from './housingKinds.js';
import { SEA_HOLDER_RE, holderAccount } from '../../net/sea/seaContractLaw.js';
import { GUILD_ID_RE } from '../marches/plotLaw.js';

/** The rules in the order the ghost lists them; `placeGhost` answers one verdict a rule. */
export const PLACE_RULES = Object.freeze(['account', 'held', 'kind', 'class', 'tenure', 'guild', 'deed', 'wilderness', 'water', 'core', 'cityPx', 'sitePx', 'road', 'struct', 'keep', 'site', 'rise', 'shore', 'pixelFull', 'pixelKeeps', 'towers', 'keeps', 'lockout', 'perDay', 'replaceHold', 'collapseHold']);
const num = (n) => (Number.isFinite(n) ? n : Infinity);
const int = (n) => Number.isSafeInteger(n) && n >= 0;
const isKeep = (kind) => kind === 'keep';
/** A camp's clearances at half (4.5); a keep's at the keep's own numbers. */
const clearPct = (kind) => (kind === 'camp' ? T['housing.place.campClearPct'] / 100 : 1);

/** The owner of a placed structure: a character (`<account>:<character>`) or, for a keep, a guild. */
export const placeOwnerOk = (ownerKind, ownerId) => (ownerKind === 'character' ? typeof ownerId === 'string' && SEA_HOLDER_RE.test(ownerId) : ownerKind === 'guild' ? typeof ownerId === 'string' && GUILD_ID_RE.test(ownerId) : false);

/**
 * EVERY RULE AT ONCE: `[rule, ok]` in PLACE_RULES order. `near` holds the client's measures: the nearest city (pixels),
 * the nearest other location (pixels), the nearest road centreline, structure footprint, keep footprint and quest / boss /
 * event / node site (metres; absent = far); `pixel` the pixel's nature; `counts` the service's counts; `holds` the site's.
 */
/** @param {any} [a] */
export function placeGhost({ kind, cls, ownerKind = 'character', ownerId = '', rank = null, guest = false, held = false, deed = true, pixel = {}, near = {}, rise = 0, counts = {}, holds = {}, nowS = 0 } = {}) {
  const keep = isKeep(kind), pct = clearPct(kind);
  const row = houseKindOk(kind) ? HOUSE_KINDS[kind] : null;
  const roadM = (keep ? T['housing.place.clearRoadKeepM'] : T['housing.place.clearRoadM']) * pct;
  const structM = T['housing.place.clearStructM'] * pct;
  const keepM = T['housing.place.clearKeepM'] * pct;
  const siteM = T['housing.place.clearSiteM'] * pct;
  const riseM = keep ? T['housing.place.maxRiseKeepM'] : T['housing.place.maxRiseM'];
  const camp = kind === 'camp';
  const mine = holds.replaceHoldFor == null || (ownerKind === 'character' ? holderAccount(holds.replaceHoldFor) === holderAccount(ownerId) : holds.replaceHoldFor === ownerId);
  return [
    ['account', !guest],
    ['held', !held],
    ['kind', !!row],
    ['class', houseClassOk(cls) && kindClassOk(kind, cls)],
    ['tenure', kindAllows(kind, 'freehold')],
    ['guild', !!row && (row.guild ? ownerKind === 'guild' && placeOwnerOk('guild', ownerId) && Number.isSafeInteger(rank) && rank <= T['housing.guild.buildRank'] : ownerKind === 'character' && placeOwnerOk('character', ownerId))],
    ['deed', camp || deed === true],
    ['wilderness', pixel.wilderness === true],
    ['water', pixel.water !== true && pixel.underwater !== true],
    ['core', pixel.marchCore !== true],
    ['cityPx', num(near.cityPx) >= Math.ceil(T['housing.place.clearCityPx'] * pct)],
    ['sitePx', num(near.sitePx) >= Math.ceil(T['housing.place.clearSitePx'] * pct)],
    ['road', num(near.roadM) >= roadM],
    ['struct', num(near.structM) >= structM],
    ['keep', num(near.keepM) >= (keep ? keepM : structM)],
    ['site', num(near.siteM) >= siteM],
    ['rise', Number.isFinite(rise) && rise >= 0 && rise <= riseM],
    ['shore', pixel.shoreWet !== true],
    ['pixelFull', (counts.pixelStructures ?? 0) < T['housing.place.perPixelMax']],
    ['pixelKeeps', !keep || (counts.pixelKeeps ?? 0) < T['housing.place.keepsPerPixel']],
    ['towers', kind !== 'tower' || (ownerKind === 'guild' ? (counts.guildTowers ?? 0) < T['housing.cap.guildTowers'] : (counts.towers ?? 0) < T['housing.cap.towers'])],
    ['keeps', !keep || (counts.guildKeeps ?? 0) < T['housing.cap.keepsPerGuild']],
    ['lockout', !(int(holds.lockedUntil) && nowS < holds.lockedUntil)],
    ['perDay', (counts.placedToday ?? 0) < T['housing.place.perDay']],
    ['replaceHold', !(int(holds.replaceHoldUntil) && nowS < holds.replaceHoldUntil) || mine],
    ['collapseHold', !(int(holds.collapseHoldUntil) && nowS < holds.collapseHoldUntil)],
  ];
}
/** THE VERDICT: the first refusing rule's word (`place-<rule>`), or the structure record's shape. */
/** @param {any} [a] */
export function placeOk(a = {}) {
  const bad = placeGhost(a).find(([, ok]) => !ok);
  if (bad) return { error: `place-${bad[0]}` };
  const { kind, cls, ownerKind = 'character', ownerId, nowS, pixel = {}, pos = [0, 0], rot = 0 } = a;
  const camp = kind === 'camp';
  return {
    ok: true, kind, cls, tier: 1, tenure: camp ? 'camp' : 'freehold', owner_kind: ownerKind, owner_id: ownerId, map_pixel: [pixel.x ?? 0, pixel.y ?? 0], pos: [Number(pos[0]) || 0, Number(pos[1]) || 0], rot: Number(rot) || 0,
    placed_s: nowS, paid_through_s: camp ? nowS + T['housing.camp.lifeS'] : nowS, nudge_until_s: nowS + T['housing.place.nudgeS'], state: 'active',
  };
}
/** A NUDGE judged: the owner moves the placed structure within the metres and the minutes; the clearances are asked again by the caller. */
/** @param {any} [a] */
export function nudgeOk({ structure, by, pos, nowS } = {}) {
  if (!structure || structure.state !== 'active') return { error: 'house-state' };
  if (!placeActorOk(structure, by, null)) return { error: 'house-owner' };
  if (!int(nowS) || nowS > (structure.nudge_until_s ?? 0)) return { error: 'place-nudge-late' };
  if (!Array.isArray(pos) || pos.length !== 2 || !pos.every((v) => Number.isFinite(v))) return { error: 'place-pos' };
  const d = Math.hypot(pos[0] - structure.pos[0], pos[1] - structure.pos[1]);
  if (d > T['housing.place.nudgeM']) return { error: 'place-nudge-far' };
  return { ok: true, pos: [pos[0], pos[1]] };
}
/** Whether `by` acts for a structure: any character of the owning account, or a guild hand at the rank. */
export function placeActorOk(structure, by, rank, rankMax = T['housing.guild.buildRank']) {
  if (!structure || typeof by !== 'string' || !by) return false;
  if (structure.owner_kind === 'character') return holderAccount(structure.owner_id) === holderAccount(by);
  return Number.isSafeInteger(rank) && rank <= rankMax;
}
/** THE LOCKOUT: failures in the hour counted; the tenth refusal locks the tool an hour from that failure. */
export function failLockOf(failsInHour, lastFailS) {
  const n = int(failsInHour) ? failsInHour : 0;
  return n >= T['housing.place.failMax'] ? (int(lastFailS) ? lastFailS : 0) + T['housing.place.failLockS'] : 0;
}
/** THE HOLDS a demolition leaves: the owner's own window on the site (the re-place hold) - nobody else may place there until it runs out. */
export const replaceHoldOf = (nowS) => ({ until: nowS + T['housing.place.replaceHoldS'] });
/** THE HOLD a collapse leaves: a random while between the bounds, from a roll in [0, 1). */
export function collapseHoldOf(nowS, roll) {
  const lo = T['housing.place.collapseHoldMinS'], hi = T['housing.place.collapseHoldMaxS'];
  const r = Number.isFinite(roll) ? Math.min(0.999_999, Math.max(0, roll)) : 0;
  return { until: nowS + lo + Math.floor((hi - lo) * r) };
}
/** Whether a built freehold with a door is a fast-travel target for this reader: by housing.freeholdFastTravel (0 none, 1 the owner and friends, 2 everyone). */
export function freeholdTravelOk(structure, { owner = false, friend = false } = {}) {
  const mode = T['housing.freeholdFastTravel'];
  if (structure?.tenure === 'camp' || !structure?.door) return false;
  return mode === 2 || (mode === 1 && (owner || friend));
}
