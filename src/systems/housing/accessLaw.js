// @ts-check
// HOUSE-BAY (HOUSING-DESIGN.md 7): THE ACCESS LADDER - UO's roles on Daggerfall's handles: the owning ACCOUNT (every
// character of it), co-owners (accounts), the guild at a rank, friends (handles), the party, a tenant, the banned, anyone;
// Wurm's precedence (the house's level, a door's over it, a container's over that, `deny` over all); keys off, doors never
// picked, a thieving friend unfriended. Every change a log row. Pure over the house record and the asker's handles.
import { HOUSING_TUNABLES as T } from './housingTunables.js';
import { holderAccount } from '../../net/sea/seaContractLaw.js';

export const HOUSE_ROLES = Object.freeze(['owner', 'coowner', 'guild', 'friend', 'party', 'tenant', 'banned', 'anyone']);
/** A house's, a door's or a container's level: who it admits (HOME1's four plus `friends` and `coowners`). */
export const HOUSE_LEVELS = Object.freeze(['private', 'coowners', 'friends', 'guild', 'party', 'public']);
export const HOUSE_LEVEL_DEFAULT = 'private';
/** The roles each level admits (the owner and co-owners stand above every level but `private`'s owner-only word). */
const ADMITS = Object.freeze({
  private: Object.freeze(['owner']),
  coowners: Object.freeze(['owner', 'coowner']),
  friends: Object.freeze(['owner', 'coowner', 'friend']),
  guild: Object.freeze(['owner', 'coowner', 'guild']),
  party: Object.freeze(['owner', 'coowner', 'party']),
  public: Object.freeze(['owner', 'coowner', 'guild', 'friend', 'party', 'tenant', 'anyone']),
});
/** The management acts, and the roles that may do each (7.1's table). */
export const HOUSE_ACTS = Object.freeze({
  sell: ['owner'], transfer: ['owner'], demolish: ['owner'], set_level: ['owner'], set_coowners: ['owner'], set_friends: ['owner', 'coowner'], ban: ['owner', 'coowner', 'friend'],
  expand: ['owner'], pay_coffer: ['owner', 'coowner'], set_look: ['owner'], build_mode: ['owner', 'coowner', 'guild'], build: ['owner', 'coowner', 'guild'],
  place: ['owner', 'coowner', 'friend', 'tenant'], lockdown: ['owner', 'coowner'], release: ['owner', 'coowner', 'friend', 'tenant'], secure: ['owner', 'coowner'], issue_key: ['owner'], change_locks: ['owner'], read_log: ['owner', 'coowner'],
});
const sameName = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length > 0 && a.toLowerCase() === b.toLowerCase();
const lower = (xs) => (Array.isArray(xs) ? xs.filter((s) => typeof s === 'string').map((s) => s.toLowerCase()) : []);

/**
 * THE ROLE of an asker at a house. `house` = { owner (`<account>:<character>`, or a guild id for a hall), owner_kind,
 * guild_id, coowners [accounts], friends [handles], bans [handles | `guild:<id>`], tenants { room: holder } }; `who` =
 * { holder (`<account>:<character>`), handle, guildId, guildRank, partyOf [owner handles], ownerHandle }. Banned beats every
 * list (UO: a banned friend is out); a tenant is one in a room of the house.
 */
export function houseRoleOf(house, who) {
  if (!house || !who) return 'anyone';
  const handle = who.handle ?? '';
  if (lower(house.bans).includes(handle.toLowerCase()) || (who.guildId && lower(house.bans).includes(`guild:${who.guildId}`.toLowerCase()))) return 'banned';
  if (house.owner_kind === 'guild' ? who.guildId === house.owner && Number.isSafeInteger(who.guildRank) && who.guildRank === 0 : holderAccount(house.owner) === holderAccount(who.holder ?? '')) return 'owner';
  if (lower(house.coowners).includes(holderAccount(who.holder ?? '').toLowerCase()) && holderAccount(who.holder ?? '')) return 'coowner';
  if (house.guild_id && who.guildId === house.guild_id) return 'guild';
  if (lower(house.friends).includes(handle.toLowerCase()) && handle) return 'friend';
  if (house.tenants && Object.values(house.tenants).some((h) => holderAccount(h) === holderAccount(who.holder ?? '') && holderAccount(h))) return 'tenant';
  if (Array.isArray(who.partyOf) && who.partyOf.some((n) => sameName(n, house.owner_handle))) return 'party';
  return 'anyone';
}
export const houseLevelOk = (v) => typeof v === 'string' && HOUSE_LEVELS.includes(v);
/** Whether a level admits a role. */
export const levelAdmits = (level, role) => role !== 'banned' && (ADMITS[houseLevelOk(level) ? level : HOUSE_LEVEL_DEFAULT] ?? ADMITS.private).includes(role);
/** A guild hand builds at the rank or above (0 the master, 1 an officer). */
export const guildBuildRankOk = (rank) => Number.isSafeInteger(rank) && rank <= T['housing.guild.buildRank'];

/**
 * MAY ENTER / OPEN / BUILD: the precedence - the house's level, then the door's or the room's override, then the
 * object's, `deny` on any winning. `object` = { level?, deny?, door?: { level?, deny? } }. A tenant opens their own room
 * whatever the house says; the owner's account always (UO: owners are the account).
 */
export function houseMayOpen(house, who, object = null) {
  const role = houseRoleOf(house, who);
  if (role === 'banned') return { ok: false, role, why: 'house-banned' };
  if (role === 'owner') return { ok: true, role, why: null };
  if (object?.deny === true || object?.door?.deny === true) return { ok: false, role, why: 'house-deny' };
  const level = object?.level ?? object?.door?.level ?? house?.level ?? HOUSE_LEVEL_DEFAULT;
  if (role === 'tenant' && object?.room != null && house?.tenants && holderAccount(house.tenants[object.room] ?? '') === holderAccount(who?.holder ?? '')) return { ok: true, role, why: null };
  if (role === 'guild' && object?.rank != null && !(Number.isSafeInteger(who?.guildRank) && who.guildRank <= object.rank)) return { ok: false, role, why: 'house-rank' };
  return levelAdmits(level, role) ? { ok: true, role, why: null } : { ok: false, role, why: 'house-shut' };
}
/** MAY DO a management act: the roles table; a guild's build acts at the build rank; building mode shut while a guest is in. */
export function houseMayAct(house, who, act, { guests = 0 } = {}) {
  const roles = HOUSE_ACTS[act];
  if (!roles) return { ok: false, role: null, why: 'house-act' };
  const role = houseRoleOf(house, who);
  if (!roles.includes(role)) return { ok: false, role, why: role === 'banned' ? 'house-banned' : 'house-role' };
  if (role === 'guild' && !guildBuildRankOk(who?.guildRank)) return { ok: false, role, why: 'house-rank' };
  if (act === 'build_mode' && guests > 0) return { ok: false, role, why: 'house-guests' };
  if ((act === 'issue_key' || act === 'change_locks') && T['housing.keys'] !== 1) return { ok: false, role, why: 'house-keys-off' };
  return { ok: true, role, why: null };
}
/** M2-13's SEAM (HOUSING-DESIGN.md 16): building stands for the owner, a co-owner or the guild at the build rank, and never while a guest is in (5.2); `why` the refusal. */
export function houseBuildOk(house, who, { guests = 0 } = {}) {
  const r = houseMayAct(house, who, 'build');
  if (!r.ok) return { ok: false, why: r.why };
  return guests > 0 ? { ok: false, why: 'house-guests' } : { ok: true, why: null };
}
/** THE LISTS' BOUNDS: a co-owner (an account, never the owner's own), a friend (a handle), a ban (a handle or a guild). */
export function listAddOk(house, kind, entry) {
  const max = kind === 'coowners' ? T['housing.coownersMax'] : kind === 'friends' ? T['housing.friendsMax'] : kind === 'bans' ? T['housing.bansMax'] : 0;
  if (!max || typeof entry !== 'string' || !entry) return { error: 'house-list' };
  const have = lower(house?.[kind]);
  if (have.includes(entry.toLowerCase())) return { error: 'house-listed' };
  if (kind === 'coowners' && holderAccount(house?.owner ?? '') === entry) return { error: 'house-self' };
  if (have.length >= max) return { error: 'house-list-full' };
  return { ok: true };
}
/** A KEY issued: off until housing.keys is 1; then at most keysMax outstanding. */
export const keyIssueOk = (outstanding) => (T['housing.keys'] !== 1 ? { error: 'house-keys-off' } : (outstanding ?? 0) >= T['housing.keysMax'] ? { error: 'house-keys-full' } : { ok: true });
/** Doors are never picked by players (MO1 / MO2): the exterior lockpick refuses a player house with the locked word. */
export const houseDoorPickable = () => T['housing.doorsPickable'] === 1;
/** THEFT: a friend who takes what is not theirs loses the role at once; the justice hook's crime is the caller's (CRIMES.Theft). */
export function theftVerdict(role) {
  return { crime: 'Theft', unfriend: role === 'friend' && T['housing.friendTheftUnfriend'] === 1 };
}
/** TRESPASS: inside a house one may not open is Trespassing; the service puts them out at its next read. */
export const trespassOf = (mayOpen) => (mayOpen?.ok ? null : { crime: 'Trespassing', out: true });
/** A LOG ROW: who, what, when - the owner reads it at the sign. */
export const houseLogRow = (act, by, what = null, nowS = 0) => ({ at: nowS, act, by, what });
