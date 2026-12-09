// @ts-check
// BUNDLE-B3-5 (design bundle spec 05 sections 5, 12.4; 02 section 9.6): LOGISTICS - the server-managed CARGO
// MANIFEST (owner, one custodian, seal, items by id, origin/destination, route policy, contract, value snapshot,
// status/version/generation), a physical Trade Pack or a hitched wagon's ENCUMBRANCE (slower, no stealth or
// invisibility, no Recall/fast travel/mail - tribute.js's refusal word), cargo EXPOSED only in a tier whose policy
// puts cargo at risk with distance-scaled risk tiers, the RISK PREVIEW before acceptance, the event-scoped CONVOY
// CONSENT (a bounded volume; flag to attack or defend for the event alone), capture or destruction changing the
// manifest once, and a destroyed convoy's SPILLED CRATES with one owner each, re-loadable. The attack flag and the
// capture are PvP acts (`open`). Pure; tuo-teams's wagon and the caravan rooms are the hosts.
import { tune } from './bundleTunables.js';
import { zonePolicyOf } from './zoneTiers.js';
import { CARGO_HELD_WORD, TRAVEL_DOORS } from './tribute.js';
import { PVP_HELD_WORD, pvpOpen } from '../pvpHold.js';

export const logisticsOn = () => tune('contests.bundle.economy.LOGISTICS_ON') > 0;
const MIN_MS = 60_000;

export const MANIFEST_STATES = Object.freeze(['sealed', 'moving', 'delivered', 'captured', 'spilled', 'destroyed']);
export const CARRY_KINDS = Object.freeze(['none', 'pack', 'wagon']);
/** @typedef {{ id: string, owner: string, custodian: string, seal: string, items: readonly { id: string, units: number }[], origin: string, destination: string, routePolicy: string, contractId: string|null, valueSnapshot: number, status: string, version: number, generation: number, lineage: readonly string[] }} Manifest */
/** A manifest sealed at the origin: unique item ids, one custodian (the owner until a handoff), the value snapshot the risk preview quotes. @returns {Manifest|null} */
export function newManifest({ id, owner, seal, items, origin, destination, routePolicy = 'lawful', contractId = null, valueSnapshot }) {
  if (!Array.isArray(items) || items.length === 0 || new Set(items.map((i) => i.id)).size !== items.length || items.some((i) => !(i.units > 0))) return null;
  return { id, owner, custodian: owner, seal, items: Object.freeze(items.map((i) => ({ id: i.id, units: Math.floor(i.units) }))), origin, destination, routePolicy, contractId, valueSnapshot: Math.max(0, Math.floor(valueSnapshot)), status: 'sealed', version: 0, generation: 0, lineage: Object.freeze([]) };
}
const bump = (m) => { m.version += 1; };
export const oneCustodian = (m) => typeof m.custodian === 'string' && m.custodian.length > 0;
/** A HANDOFF of custody: both present in the same cell (never an alt handoff over a door), the manifest moving or sealed. */
export function handoffCustody(m, to, { sameCell }) {
  if (!sameCell || !to || to === m.custodian || !['sealed', 'moving'].includes(m.status)) return false;
  m.custodian = to;
  m.status = 'moving';
  bump(m);
  return true;
}
/** ENCUMBRANCE: a pack or a wagon slows the carrier and closes stealth, invisibility and the travel doors. */
export function encumbrance(kind) {
  if (kind === 'pack') return { speedX: tune('contests.bundle.economy.PACK_SPEED_X'), stealth: false, invisibility: false, travelDoors: false };
  if (kind === 'wagon') return { speedX: tune('contests.bundle.economy.WAGON_SPEED_X'), stealth: false, invisibility: false, travelDoors: false };
  return { speedX: 1, stealth: true, invisibility: true, travelDoors: true };
}
/** The travel doors refuse a custodian with cargo in hand (the tribute law's word); an unknown door is not a door. */
export const cargoTravelRefusal = (m, account, door) => (TRAVEL_DOORS.includes(door) && m.custodian === account && ['sealed', 'moving'].includes(m.status) ? CARGO_HELD_WORD : null);
/** EXPOSED: cargo moving through a tier whose policy puts cargo at risk (02's matrix); a lawful route policy through Civilized ground is never exposed. */
export const exposed = (tier) => zonePolicyOf(tier).cargoAtRisk;
/** The distance-scaled risk tier of an exposed leg: floor(leagues / RISK_TIER_LEAGUES), 0..3. */
export const riskTier = (leagues) => Math.min(3, Math.max(0, Math.floor(Math.max(0, leagues) / tune('contests.bundle.economy.RISK_TIER_LEAGUES'))));
/**
 * The RISK PREVIEW shown before acceptance: the route's legs (tier, leagues), the exposed leagues, the highest risk
 * tier, the fee quoted, the value at risk (the snapshot where any leg is exposed).
 * @param {{ legs: readonly { tier: string, leagues: number }[], fee: number, valueSnapshot: number }} r
 */
export function riskPreview({ legs, fee, valueSnapshot }) {
  const leagues = legs.reduce((s, l) => s + l.leagues, 0);
  const exposedLegs = legs.filter((l) => exposed(l.tier));
  const exposedLeagues = exposedLegs.reduce((s, l) => s + l.leagues, 0);
  const risk = exposedLegs.length ? Math.max(...exposedLegs.map((l) => riskTier(l.leagues))) : 0;
  return { leagues, exposedLeagues, risk, fee, valueAtRisk: exposedLegs.length ? valueSnapshot : 0 };
}

// ── convoy consent (12.4; 02 section 9.6) ──
/** @typedef {{ manifestId: string, openedAt: number, expiresAt: number, volumeM: number, flags: Map<string, 'attack'|'defend'> }} ConvoyEvent */
/** @returns {ConvoyEvent} */
export const openConvoyEvent = (manifestId, nowMs) => ({ manifestId, openedAt: nowMs, expiresAt: nowMs + tune('contests.bundle.economy.CONVOY_CONSENT_MIN') * MIN_MS, volumeM: tune('contests.bundle.economy.CONVOY_VOLUME_M'), flags: new Map() });
/** FLAG for the event: inside the volume, before expiry, once; the attack flag is a PvP act (held -> the hold's word). */
export function flagFor(ev, account, side, { nowMs, inVolume, open = pvpOpen() }) {
  if (side !== 'attack' && side !== 'defend') return 'side';
  if (nowMs >= ev.expiresAt) return 'expired';
  if (!inVolume) return 'outside';
  if (ev.flags.has(account)) return 'flagged';
  if (side === 'attack' && !open) return PVP_HELD_WORD;
  ev.flags.set(account, side);
  return 'ok';
}
export const flaggedFor = (ev, account, nowMs) => (nowMs < ev.expiresAt ? ev.flags.get(account) ?? null : null);
/** CAPTURE changes the manifest's ownership once (the items keep their ids; the lineage records the prior owner); a PvP act. */
export function captureManifest(m, by, { open = pvpOpen() } = {}) {
  if (!open) return PVP_HELD_WORD;
  if (!['sealed', 'moving'].includes(m.status) || by === m.owner) return 'state';
  m.lineage = Object.freeze([...m.lineage, m.owner]);
  m.owner = by;
  m.custodian = by;
  m.status = 'captured';
  m.generation += 1;
  bump(m);
  return 'ok';
}
/** DESTROYED: the manifest spills one crate per item, each with no owner yet and an expiry; once. */
export function destroyManifest(m, nowMs) {
  if (!['sealed', 'moving', 'captured'].includes(m.status)) return [];
  m.status = 'spilled';
  bump(m);
  return m.items.map((i) => ({ id: `${m.id}:${i.id}`, itemId: i.id, units: i.units, owner: null, from: m.id, expiresAt: nowMs + tune('contests.bundle.tithe.DROP_EXPIRY_S') * 1000, state: 'spilled' }));
}
/** A crate CLAIMED in place has one owner; a second claim finds it taken; an expired crate is gone. */
export function claimCrate(c, by, nowMs) {
  if (c.state !== 'spilled' || c.owner != null || nowMs >= c.expiresAt) return false;
  c.owner = by;
  c.state = 'claimed';
  return true;
}
/** A claimed crate RE-LOADED onto a manifest the claimant holds custody of: the item keeps its id, the crate is spent. */
export function reloadCrate(c, m) {
  if (c.state !== 'claimed' || c.owner !== m.custodian || !['sealed', 'moving', 'captured'].includes(m.status) || m.items.some((i) => i.id === c.itemId)) return false;
  m.items = Object.freeze([...m.items, { id: c.itemId, units: c.units }]);
  c.state = 'reloaded';
  bump(m);
  return true;
}
/** DELIVERED at the destination by the custodian, once. */
export function deliverManifest(m, { at, by }) {
  if (!['sealed', 'moving', 'captured'].includes(m.status) || at !== m.destination || by !== m.custodian) return false;
  m.status = 'delivered';
  bump(m);
  return true;
}
/** The wire's copy for a third party: owner and custodian are private (05 section 10: never a live route or identity). */
export const manifestPublic = (m) => ({ id: m.id, status: m.status, items: m.items.length, origin: m.origin, destination: m.destination, version: m.version });
