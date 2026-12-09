// @ts-check
// GUILD-SEA-A (GUILD-SEA-PLAN 2.4): THE CONVOY ROSTER - a player's or a guild's: its master (the travel group's leader),
// its vessels and their roles, the lane and the ports, and its states. The travel group under it is the land one,
// untouched; this row is what the posts name and the witness verifies.
import { SEA_ID_RE, seaHolderOk } from './seaContractLaw.js';
import { GUILD_RANK_MASTER, GUILD_RANK_OFFICER } from '../guild/guildLaw.js';

export const SEA_CONVOY_TUNABLES = Object.freeze({ 'seaConvoy.vessels.max': 6, 'seaConvoy.name.max': 24 });
export const SEA_CONVOY_STATE = Object.freeze({ inPort: 'in_port', underway: 'underway', arrived: 'arrived', lost: 'lost' });
export const SEA_VESSEL_ROLES = Object.freeze(['flag', 'merchant', 'escort']);
const uidOk = (u) => Number.isSafeInteger(u) && u >= 0;

/** A roster judged: the row, or `{ error }`. Exactly one flag vessel; the master a `<account>:<character>` holder. */
/** @param {any} [o] */
export function seaConvoyOk({ id, ownerKind, ownerId, master, name = '', vessels = [], lane = null, from = null, to = null } = {}) {
  if (typeof id !== 'string' || !SEA_ID_RE.test(id)) return { error: 'sea-convoy' };
  if (ownerKind !== 'character' && ownerKind !== 'guild') return { error: 'sea-convoy-owner' };
  if (typeof ownerId !== 'string' || !ownerId) return { error: 'sea-convoy-owner' };
  if (!seaHolderOk(master)) return { error: 'sea-convoy-master' };
  if (!Array.isArray(vessels) || !vessels.length || vessels.length > SEA_CONVOY_TUNABLES['seaConvoy.vessels.max']) return { error: 'sea-convoy-vessels' };
  const seen = new Set();
  for (const v of vessels) {
    if (!v || !uidOk(v.uid) || seen.has(v.uid) || !SEA_VESSEL_ROLES.includes(v.role) || !seaHolderOk(v.captain)) return { error: 'sea-convoy-vessels' };
    seen.add(v.uid);
  }
  if (vessels.filter((v) => v.role === 'flag').length !== 1) return { error: 'sea-convoy-flag' };
  return {
    id, owner_kind: ownerKind, owner_id: ownerId, master, name: String(name ?? '').slice(0, SEA_CONVOY_TUNABLES['seaConvoy.name.max']),
    vessels: vessels.map((v) => ({ uid: v.uid, captain: v.captain, role: v.role })), lane, from_port: from, to_port: to, state: SEA_CONVOY_STATE.inPort,
  };
}

/** The states the roster moves through: in port -> under way -> arrived | lost; arrived back in port for the next run. */
export function seaConvoyNext(state, act) {
  if (act === 'go') return state === SEA_CONVOY_STATE.inPort ? SEA_CONVOY_STATE.underway : null;
  if (act === 'arr') return state === SEA_CONVOY_STATE.underway ? SEA_CONVOY_STATE.arrived : null;
  if (act === 'lost') return state === SEA_CONVOY_STATE.underway ? SEA_CONVOY_STATE.lost : null;
  if (act === 'dock') return state === SEA_CONVOY_STATE.arrived || state === SEA_CONVOY_STATE.lost ? SEA_CONVOY_STATE.inPort : null;
  return null;
}

/** A guild Officer may replace the master before `go`, never under way; a character-owned convoy's master is its owner. */
export function seaConvoyMasterMay(roster, { byRank = null, byHolder = null } = {}) {
  if (!roster || roster.state === SEA_CONVOY_STATE.underway) return false;
  if (roster.owner_kind === 'guild') return byRank === GUILD_RANK_MASTER || byRank === GUILD_RANK_OFFICER;
  return byHolder === roster.master;
}

/** The posts a convoy carries at most: its flag vessel's berths and an escort captain a hull (the party's bound is the land's). */
export const seaConvoyPostsMax = (roster, berths) => Math.max(0, berths | 0) + (roster?.vessels ?? []).filter((v) => v.role === 'escort').length;
