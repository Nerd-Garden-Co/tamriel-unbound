// @ts-check
// BUNDLE-B3-3 (design bundle spec 04 section 2.2; 05 sections 5.1, 12.2; 04 section 9.2): STRUCTURES AND SUPPLY -
// the eleven structure kinds x four tiers as table rows over the shipped fort tiers (seats/fort.rs; no player free
// placement: operator-shipped footprints), staged material DELIVERY toward a server-owned blueprint, a captured
// structure inheriting its damage, repair under a rate cap and never a defensive blocker during a siege; the
// GARRISON STOCK TICK (3/6 units per person per UTC day, idempotent per day id, downtime catch-up capped, decay at
// zero and never a lockout, a secure share never raided and a surplus that matures), raided stock as a carried LOAD
// that reverts unless delivered in REVERT_MIN. Pure; the stockpile and the writs are the hosts. B0's Depot law in src.
import { tune } from './bundleTunables.js';

export const structuresOn = () => tune('contests.bundle.economy.STRUCTURES_ON') > 0;
const MIN_MS = 60_000;

/** The eleven kinds (2.2) with their function word and whether a siege may damage them (siege-specific damage rights). */
export const STRUCTURE_KINDS = Object.freeze([
  Object.freeze({ kind: 'chancery', role: 'administration', blocker: false, siegeTarget: false, warHq: true }),
  Object.freeze({ kind: 'watchtower', role: 'sightings', blocker: false, siegeTarget: true, warHq: false }),
  Object.freeze({ kind: 'depot', role: 'stock', blocker: false, siegeTarget: true, warHq: false }),
  Object.freeze({ kind: 'barracks', role: 'readiness', blocker: false, siegeTarget: true, warHq: false }),
  Object.freeze({ kind: 'armory', role: 'production', blocker: false, siegeTarget: true, warHq: false }),
  Object.freeze({ kind: 'stable', role: 'transport', blocker: false, siegeTarget: true, warHq: false }),
  Object.freeze({ kind: 'production', role: 'regional_production', blocker: false, siegeTarget: true, warHq: false }),
  Object.freeze({ kind: 'market', role: 'commerce', blocker: false, siegeTarget: false, warHq: false }),
  Object.freeze({ kind: 'shrine', role: 'ritual', blocker: false, siegeTarget: false, warHq: false }),
  Object.freeze({ kind: 'palisade', role: 'defense', blocker: true, siegeTarget: true, warHq: false }),
  Object.freeze({ kind: 'diplomatic_hall', role: 'treaties', blocker: false, siegeTarget: false, warHq: false }),
]);
export const kindOf = (kind) => STRUCTURE_KINDS.find((k) => k.kind === kind) ?? null;
/** The four tiers (2.2): time + delivered materials + maintenance; the materials are one abstract unit at the MVP (05 section 5.1). */
export const TIERS = Object.freeze([
  Object.freeze({ tier: 1, name: 'occupied', materials: 0, days: 0, health: 100, stockCapacity: 600 }),
  Object.freeze({ tier: 2, name: 'fortified', materials: 100, days: 2, health: 200, stockCapacity: 1200 }),
  Object.freeze({ tier: 3, name: 'established', materials: 250, days: 4, health: 350, stockCapacity: 2400 }),
  Object.freeze({ tier: 4, name: 'citadel', materials: 500, days: 7, health: 500, stockCapacity: 4800 }),
]);
export const tierRow = (tier) => TIERS.find((t) => t.tier === tier) ?? null;
/** The whole table: 44 rows, each kind at each tier, the kind's health scaled by nothing (one abstract unit). */
export const structureTable = () => STRUCTURE_KINDS.flatMap((k) => TIERS.map((t) => ({ kind: k.kind, tier: t.tier, name: t.name, materials: t.materials, days: t.days, health: t.health, blocker: k.blocker })));

/** @typedef {{ id: string, parcelId: string, kind: string, tier: number, health: number, delivered: number, startedAt: number|null, version: number, damaged: boolean }} Structure */
/** A structure stands at tier 1 (occupied) when the footprint is taken; nothing is placed by a player. @returns {Structure} */
export const newStructure = (id, parcelId, kind) => ({ id, parcelId, kind, tier: 1, health: TIERS[0].health, delivered: 0, startedAt: null, version: 0, damaged: false });
/** STAGED DELIVERY: materials toward the next tier accumulate; the upgrade needs its full materials AND its days since the first delivery. */
export function deliverMaterials(s, units, nowMs) {
  const next = tierRow(s.tier + 1);
  if (!next || !(units > 0)) return 0;
  const room = next.materials - s.delivered;
  const put = Math.min(room, Math.floor(units));
  if (put <= 0) return 0;
  if (s.startedAt == null) s.startedAt = nowMs;
  s.delivered += put;
  s.version += 1;
  return put;
}
/** The inspection: the upgrade lands only when materials and time both stand; the new tier's health is inherited by share (a damaged structure stays damaged). */
export function inspectUpgrade(s, nowMs) {
  const cur = tierRow(s.tier);
  const next = tierRow(s.tier + 1);
  if (!cur || !next) return { ok: false, why: 'top_tier' };
  if (s.delivered < next.materials) return { ok: false, why: 'materials', left: next.materials - s.delivered };
  if (s.startedAt == null || nowMs - s.startedAt < next.days * 86_400_000) return { ok: false, why: 'time' };
  const share = cur.health > 0 ? s.health / cur.health : 1;
  s.tier = next.tier;
  s.health = Math.floor(next.health * share);
  s.delivered = 0;
  s.startedAt = null;
  s.version += 1;
  return { ok: true, tier: s.tier };
}
/** Damage under a siege's rights only (4.2): a non-target kind takes none; health never below zero. */
export function damageStructure(s, units, { siegeRights }) {
  const k = kindOf(s.kind);
  if (!k || !siegeRights || !k.siegeTarget || !(units > 0)) return 0;
  const d = Math.min(s.health, Math.floor(units));
  s.health -= d;
  s.damaged = s.health < (tierRow(s.tier)?.health ?? 0);
  s.version += 1;
  return d;
}
/** CAPTURE inherits the damage, never an instant maximum readiness (2.2). */
export function captureStructure(s) {
  s.version += 1;
  return { health: s.health, damaged: s.damaged, tier: s.tier };
}
/**
 * REPAIR consumes existing supplies under a rate cap (REPAIR_RATE_CAP of the tier's health per day) and never raises
 * a strategic blocker while a siege is open; answers the health restored.
 */
export function repairStructure(s, { supplies, repairedToday, siegeOpen }) {
  const k = kindOf(s.kind);
  const t = tierRow(s.tier);
  if (!k || !t || (siegeOpen && k.blocker)) return 0;
  const cap = Math.floor(t.health * tune('contests.bundle.economy.REPAIR_RATE_CAP')) - repairedToday;
  const r = Math.min(Math.max(0, cap), t.health - s.health, Math.max(0, Math.floor(supplies)));
  if (r <= 0) return 0;
  s.health += r;
  s.damaged = s.health < t.health;
  s.version += 1;
  return r;
}

// ── the garrison stock tick (05 section 5.1; 12.2; 04 section 9.2) ──
export const SUPPLY_CATEGORIES = Object.freeze(['food', 'materials', 'ammunition', 'medicine', 'reagents']);
export const rationPerDay = (siege) => tune(siege ? 'contests.bundle.economy.SIEGE_RATION_PER_DAY' : 'contests.bundle.economy.RATION_PER_DAY');
/** @typedef {{ stock: number, ticked: Set<number>, decaying: boolean, lockedOut: boolean, matured: number, version: number }} Depot */
/** @returns {Depot} */
export const newDepot = (stock = 0) => ({ stock: Math.max(0, Math.floor(stock)), ticked: new Set(), decaying: false, lockedOut: false, matured: 0, version: 0 });
/**
 * ONE TICK per UTC day id: deliveries in, personnel x ration out in whole units, never below zero; a replayed day
 * consumes nothing; zero stock starts decay and locks nobody out; the unraided surplus matures a day.
 */
export function tickDepot(d, dayId, personnel, siege, delivered = 0) {
  if (!Number.isSafeInteger(dayId) || d.ticked.has(dayId)) return false;
  d.ticked.add(dayId);
  d.stock += Math.max(0, Math.floor(delivered));
  const eat = Math.floor(Math.max(0, personnel) * rationPerDay(siege));
  d.stock = Math.max(0, d.stock - eat);
  d.decaying = d.stock === 0;
  d.lockedOut = false;
  d.matured = d.stock > 0 ? d.matured + 1 : 0;
  d.version += 1;
  return true;
}
/** Downtime CATCH-UP: at most CATCHUP_CAP_DAYS of the missed days are ticked, the newest ones. */
export function catchUpDepot(d, fromDay, toDay, personnel, siege, deliveredPerDay = 0) {
  const cap = tune('contests.bundle.economy.CATCHUP_CAP_DAYS');
  const first = Math.max(fromDay, toDay - cap + 1);
  let n = 0;
  for (let day = first; day <= toDay; day++) if (tickDepot(d, day, personnel, siege, deliveredPerDay)) n += 1;
  return n;
}
/** The days the stock lasts at the net burn (the spec's 30 / 7.5); Infinity when deliveries cover the burn. */
export function daysOfStock(stock, personnel, siege, deliveredPerDay = 0) {
  const net = personnel * rationPerDay(siege) - deliveredPerDay;
  return net > 0 ? stock / net : Infinity;
}
export const secureShare = (d) => Math.floor(d.stock * tune('contests.bundle.economy.SECURE_SHARE'));
export const surplus = (d) => d.stock - secureShare(d);
/** READINESS (05 section 5.1): draws from both shares; decays at zero stock at DECAY_PER_DAY per day, bounded, never a lockout. */
export function readiness(d, daysAtZero = 0) {
  if (d.stock > 0) return 1;
  return Math.max(0, 1 - tune('contests.bundle.economy.DECAY_PER_DAY') * Math.max(0, Math.floor(daysAtZero)));
}

// ── raids take the surplus, never the core; deliver-or-revert (04 section 9.2) ──
/** @typedef {{ id: string, from: string, carrier: string, units: number, takenAt: number, revertAt: number, state: 'carried'|'delivered'|'reverted' }} Load */
/**
 * A RAID lifts only the surplus into a carried load with a revert timer; a PvP act - it stands only while the realm
 * opens `pvp` (`open`); on prod nothing is lifted.
 * @returns {Load|null}
 */
export function raidDepot(d, { loadId, carrier, ask, nowMs, open }) {
  if (!open) return null;
  const take = Math.min(Math.max(0, Math.floor(ask)), surplus(d));
  if (take <= 0) return null;
  d.stock -= take;
  d.matured = 0;
  d.version += 1;
  return { id: loadId, from: 'depot', carrier, units: take, takenAt: nowMs, revertAt: nowMs + tune('contests.bundle.economy.REVERT_MIN') * MIN_MS, state: 'carried' };
}
/** DELIVERED to a friendly depot inside the window: the units land there once. */
export function deliverLoad(load, friendly, nowMs) {
  if (load.state !== 'carried' || nowMs >= load.revertAt) return false;
  friendly.stock += load.units;
  friendly.version += 1;
  load.state = 'delivered';
  return true;
}
/** REVERTED to the victim past the window: the units return once; the run home was the counter-raid window. */
export function revertLoad(load, victim, nowMs) {
  if (load.state !== 'carried' || nowMs < load.revertAt) return false;
  victim.stock += load.units;
  victim.version += 1;
  load.state = 'reverted';
  return true;
}
/** The alert cascade's rings (04 section 9.2, EVE's): at once here, the neighbours after 2 min, two away after 5. */
export const ALERT_CASCADE_MIN = Object.freeze([0, 2, 5]);
export const alertRingAt = (takenAt, nowMs) => ALERT_CASCADE_MIN.filter((m) => nowMs - takenAt >= m * MIN_MS).length - 1;
