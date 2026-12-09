// @ts-check
// ER-7 (design "Stables as teams", "Cities sponsor races"): a stable is a guild structure with shared horses, a brand,
// buildings and a roster - riders, a breeder, a vet, crews, a navigator, a captain. Shared stud journals and route books
// are guild assets with read permissions by rank, so a defector who leaves loses the shelf (what was copied before is
// the copy's own, ER-3's). Cities sponsor races for prestige and build a racecourse and a quay off their count. The
// stable's rows are the server's; this law judges membership, access and the city's ledger.
import { tune } from './circuitTunables.js';
import { BUILDINGS } from './sinks.js';

export const ROLES = Object.freeze(['rider', 'breeder', 'vet', 'crew', 'navigator', 'captain']);
/** @typedef {{ who: string, role: string, rank: number }} Member */
/** @typedef {{ id: string, name: string, brand: string, members: readonly Member[], buildings: readonly string[], shelf: readonly { id: string, kind: 'journal'|'routeBook' }[], horses: readonly string[] }} Stable */

/** A stable founded by FOUNDERS_MIN or more, one brand, no building yet. @param {{ id: string, name: string, brand: string, founders: readonly string[] }} s @returns {{ ok: boolean, why: string|null, stable: Stable|null }} */
export function foundStable(s) {
  const founders = [...new Set(s.founders)];
  if (founders.length < tune('endurance.stable.FOUNDERS_MIN')) return { ok: false, why: 'founders', stable: null };
  if (!String(s.brand ?? '').trim()) return { ok: false, why: 'brand', stable: null };
  return { ok: true, why: null, stable: Object.freeze({ id: s.id, name: s.name, brand: s.brand, members: Object.freeze(founders.map((who) => Object.freeze({ who, role: 'rider', rank: tune('endurance.stable.SHARED_WRITE_RANK') }))), buildings: Object.freeze([]), shelf: Object.freeze([]), horses: Object.freeze([]) }) };
}
/** Joining: a known role, under the roster cap, not already in; a newcomer reads nothing until ranked. @param {Stable} st */
export function join(st, who, role) {
  if (!ROLES.includes(role)) return { ok: false, why: 'role', stable: st };
  if (st.members.some((m) => m.who === who)) return { ok: false, why: 'member', stable: st };
  if (st.members.length >= tune('endurance.stable.ROSTER_MAX')) return { ok: false, why: 'roster', stable: st };
  return { ok: true, why: null, stable: Object.freeze({ ...st, members: Object.freeze([...st.members, Object.freeze({ who, role, rank: 0 })]) }) };
}
/** Leaving (or being put out): the member goes, the shelf stays; the knowledge they copied before is theirs. @param {Stable} st */
export const leave = (st, who) => Object.freeze({ ...st, members: Object.freeze(st.members.filter((m) => m.who !== who)) });
/** The shelf a member may read: at SHARED_READ_RANK; nothing for an outsider or a defector. @param {Stable} st */
export function shelfVisibleTo(st, who) {
  const m = st.members.find((x) => x.who === who);
  if (!m || m.rank < tune('endurance.stable.SHARED_READ_RANK')) return Object.freeze([]);
  return st.shelf;
}
/** Adding to the shelf needs SHARED_WRITE_RANK. @param {Stable} st */
export function shelve(st, who, item) {
  const m = st.members.find((x) => x.who === who);
  if (!m || m.rank < tune('endurance.stable.SHARED_WRITE_RANK')) return { ok: false, why: 'rank', stable: st };
  if (st.shelf.some((x) => x.id === item.id)) return { ok: false, why: 'shelved', stable: st };
  return { ok: true, why: null, stable: Object.freeze({ ...st, shelf: Object.freeze([...st.shelf, Object.freeze({ id: item.id, kind: item.kind })]) }) };
}
/** A building raised: the kind known, paid for by the caller. @param {Stable} st */
export const build = (st, b) => (BUILDINGS.includes(b) ? { ok: true, why: null, stable: Object.freeze({ ...st, buildings: Object.freeze([...st.buildings, b]) }) } : { ok: false, why: 'building', stable: st });
/** Whether a member may ride a shared horse: riders and crews ride; a breeder, vet, navigator or captain does not. @param {Stable} st */
export const mayRide = (st, who) => ['rider', 'crew'].includes(st.members.find((m) => m.who === who)?.role ?? '');
/** A new horse stands QUARANTINE_DAYS in the quarantine barn before it joins the yard; without the barn it joins at once, at the yard's risk. @param {Stable} st */
export const quarantineDays = (st) => (st.buildings.includes('quarantine') ? tune('endurance.stable.QUARANTINE_DAYS') : 0);

/** @typedef {{ city: string, racesSponsored: number, seaRacesSponsored: number, gold: number }} CityLedger */
/** A city's sponsorship ledger: the races and the gold, the prestige off the gold, the racecourse and quay once the counts are met. @param {CityLedger} c */
export function citySponsor(c, { gold, sea = false }) {
  const g = Math.max(0, Math.floor(gold));
  const next = Object.freeze({ city: c.city, racesSponsored: c.racesSponsored + 1, seaRacesSponsored: c.seaRacesSponsored + (sea ? 1 : 0), gold: c.gold + g });
  return Object.freeze({ ledger: next, prestige: next.gold * tune('endurance.stable.CITY_PRESTIGE_PER_GOLD'), racecourse: next.racesSponsored >= tune('endurance.stable.CITY_RACECOURSE_RACES'), quay: next.seaRacesSponsored >= tune('endurance.stable.CITY_QUAY_SEA_RACES') });
}
