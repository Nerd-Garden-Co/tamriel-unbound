// @ts-check
// Patrol contracts: hold a lane for a set time with enough encounters resolved; the evidence is the relay's, not the holder's word.
// A guild's patrol is escrowed from its treasury, and a crown port's is the service's own writ.
import { SEA_PROTECT_TUNABLES as T } from './seaProtectTunables.js';
import { SEA_STATE, SEA_CONTRACT_TUNABLES as CT, seaAcceptOk, seaTransition, seaVerdictPays } from './seaContractLaw.js';
import { seaMay } from './seaGuildBookLaw.js';
import { countDeeds } from './seaEscortReceipts.js';
import { hashKey } from '../wire.js';

export const PATROL_KIND = 'patrol';
const DAY_S = 86_400;
const int = (n) => Number.isSafeInteger(n) && n >= 0;
/** A lane key as seaLanes.js laneNetwork spells it (`<a.id>-<b.id>`). */
export const laneKeyOk = (k) => typeof k === 'string' && /^\d{1,10}-\d{1,10}$/.test(k);

/** THE PAY of a patrol: a minute's gold for the minutes, the hunt's pay an encounter asked (PAY_BASE.hunt). */
export const patrolPayOf = (minutes, encounters) => minutes * T['seaProtect.patrol.payPerMinute'] + encounters * T['seaProtect.patrol.payPerEncounter'];

/** The terms held to their bounds, or `{ error }`. */
/** @param {any} [o] */
export function patrolTermsOf({ lane, minutes, encounters, pay = null } = {}) {
  if (!laneKeyOk(lane)) return { error: 'sea-lane' };
  if (!int(minutes) || minutes < T['seaProtect.patrol.minutesMin'] || minutes > T['seaProtect.patrol.minutesMax']) return { error: 'sea-patrol' };
  if (!int(encounters) || encounters > T['seaProtect.patrol.encountersMax']) return { error: 'sea-patrol' };
  const due = patrolPayOf(minutes, encounters);
  if (pay != null && (!int(pay) || pay < 1 || pay > due)) return { error: 'sea-pay' };
  return { pay: 'flat', pay_flat: pay ?? due, days: T['seaProtect.patrol.days'], lane, minutes, encounters };
}

/** A PATROL POSTED by a guild: an Officer's power, the treasury's budget, A's caps. */
/** @param {any} [o] */
export function seaPatrolOk({ guildId, rank, grant = null, lane, minutes, encounters, pay = null, nowS, open = 0, budget = Infinity, held = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (held) return { error: 'sea-held' };
  if (typeof guildId !== 'string' || !guildId) return { error: 'sea-guild' };
  if (!seaMay(rank, 'postRun', grant)) return { error: 'sea-rank' };
  if (open >= CT['seaContract.guildPosts.max']) return { error: 'sea-posts-full' };
  const terms = patrolTermsOf({ lane, minutes, encounters, pay });
  if ('error' in terms) return terms;
  if (terms.pay_flat > budget) return { error: 'sea-budget' };
  return { kind: PATROL_KIND, poster_kind: 'guild', poster_id: guildId, convoy_id: null, post: null, terms, escrow: terms.pay_flat, collateral: 0, accept_by: nowS + CT['seaContract.accept.s'], complete_by: nowS + terms.days * DAY_S, state: SEA_STATE.posted, posted_at: nowS };
}

/** THE ADMIRALTY'S WRIT (3.3 "the Admiralty wants the Betony lane patrolled"): a crown port posts one a lane a day,
 *  its minutes and encounters drawn from the lane's own key and the day - the same writ on every client. */
/** @param {any} [o] */
export function patrolWritOf({ portKey, lane, day, nowS } = {}) {
  if (typeof portKey !== 'string' || !portKey || !laneKeyOk(lane) || !Number.isFinite(day)) return null;
  const h = hashKey(`${portKey}:${lane}:patrol:${day | 0}`) >>> 0;
  const minutes = T['seaProtect.patrol.minutesMin'] + (h % 5) * 10;
  const encounters = 1 + ((h >>> 8) % 3);
  const terms = patrolTermsOf({ lane, minutes, encounters });
  if ('error' in terms) return null;
  return { kind: PATROL_KIND, poster_kind: 'place', poster_id: portKey, convoy_id: null, post: null, terms, escrow: terms.pay_flat, collateral: 0, accept_by: nowS + DAY_S, complete_by: nowS + terms.days * DAY_S, state: SEA_STATE.posted, posted_at: nowS, writ: `${portKey}:${lane}:${day | 0}` };
}

/** A patrol taken: A's accept (a guild's own members may hold its patrol - the alt rule is the convoy's, not the lane's). */
/** @param {any} [o] */
export function seaPatrolAcceptOk({ contract, holder, nowS, holds = 0, bars = [], held = false, guest = false } = {}) {
  if (!contract || contract.kind !== PATROL_KIND) return { error: 'sea-kind' };
  return seaAcceptOk({ contract, holder, now: nowS, holds, master: null, bars, held, guest });
}

/**
 * THE EVIDENCE (3.3): `presence` the relay's `[{ room, enterS, leaveS }]` for the holder's socket, `laneRooms` the lane's
 * cell rooms, `receipts` the encounters' receipts. Minutes in the lane's rooms inside the term, distinct ships resolved.
 */
/** @param {any} [o] */
export function patrolEvidenceOk({ contract, presence = [], laneRooms = [], receipts = [], nowS = Infinity } = {}) {
  if (!contract || contract.kind !== PATROL_KIND) return { ok: false, why: 'sea-kind' };
  if (contract.state !== SEA_STATE.accepted && contract.state !== SEA_STATE.underway) return { ok: false, why: 'sea-state' };
  const since = contract.accepted_at ?? 0, until = Math.min(nowS, contract.complete_by ?? Infinity);
  let seconds = 0;
  for (const p of Array.isArray(presence) ? presence : []) {
    if (!p || !laneRooms.includes(p.room) || !Number.isFinite(p.enterS)) continue;
    const a = Math.max(p.enterS, since), b = Math.min(Number.isFinite(p.leaveS) ? p.leaveS : until, until);
    if (b > a) seconds += b - a;
  }
  const minutes = Math.floor(seconds / 60);
  const deeds = countDeeds(receipts, { holder: contract.holder_id, since, until, max: T['seaProtect.patrol.encountersMax'] });
  if (minutes < contract.terms.minutes) return { ok: false, why: 'sea-patrol-short', minutes, encounters: deeds.deeds };
  if (deeds.deeds < contract.terms.encounters) return { ok: false, why: 'sea-patrol-quiet', minutes, encounters: deeds.deeds };
  return { ok: true, minutes, encounters: deeds.deeds, ships: deeds.ships };
}

/** A's statements over the row; the port's tithe where the poster is a crown port (the Admiralty keeps its own tithe). */
export const seaPatrolVerdictPays = (c, verdict, o = {}) => seaVerdictPays(c, verdict, c?.poster_kind === 'place' ? { ...o, tithePct: 0, port: null } : o);
export const seaPatrolStep = (c, act) => seaTransition(c?.state, act);
/** The crown's thanks for a patrol done (STANDING_DONE.hunt). */
export const patrolStanding = () => T['seaProtect.patrol.standing'];
