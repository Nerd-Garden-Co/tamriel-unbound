// @ts-check
// Protection contracts: a guild or convoy master hires a hull to sail its lane beside its convoys for a number of legs.
// An escort of a guild at war with the poster's is refused (sea-enemy).
import { SEA_PROTECT_TUNABLES as T } from './seaProtectTunables.js';
import { SEA_STATE, SEA_CONTRACT_TUNABLES as CT, seaAcceptOk, seaTransition, seaVerdictPays, seaHolderOk, seaIdOk } from './seaContractLaw.js';
import { seaMay } from './seaGuildBookLaw.js';
import { laneKeyOk } from './seaPatrolLaw.js';
import { escortBonusOf } from './seaEscortReceipts.js';
import { seaEnemyOk } from './seaWarRules.js';

export const PROTECTION_KIND = 'protection';
const DAY_S = 86_400;
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** THE KNIGHTLY ORDERS (FACTION.TXT's ten, DFU's KnightlyOrderRegions in the buildingNames order - the same ten numbers
 *  systems/topicTree.js KNIGHTLY_ORDER_REGIONS carries, repeated here so the service's law loads no talk graph; the crown
 *  each sails for where the plan names one): the escort KIND rows per order - AI only (owner D11's default). */
const KNIGHTLY_ORDER_REGIONS = Object.freeze([0x05, 0x11, 0x12, 0x14, 0x15, 0x16, 0x17, 0x2b, 0x33, 0x37]);
const ORDER_KEYS = Object.freeze(['Raven', 'Dragon', 'Owl', 'Candle', 'Flame', 'Horn', 'Rose', 'Wheel', 'Scarab', 'Hawk']);
const ORDER_NAMES = Object.freeze({ Raven: 'Order of the Raven', Dragon: 'Knights of the Dragon', Owl: 'Knights of the Owl', Candle: 'Order of the Candle', Flame: 'Knights of the Flame', Horn: 'Host of the Horn', Rose: 'Knights of the Rose', Wheel: 'Knights of the Wheel', Scarab: 'Order of the Scarab', Hawk: 'Knights of the Hawk' });
const ORDER_CROWN = Object.freeze({ Dragon: 'Daggerfall', Rose: 'Wayrest', Candle: 'Sentinel' });
export const SEA_ORDER_ESCORTS = Object.freeze(ORDER_KEYS.map((key, i) => Object.freeze({ key, name: ORDER_NAMES[key], region: KNIGHTLY_ORDER_REGIONS[i], crown: ORDER_CROWN[key] ?? null, feePerLeg: T['seaProtect.protection.orderFeePerLeg'], faction: 'navy' })));
export const orderOf = (key) => SEA_ORDER_ESCORTS.find((o) => o.key === key) ?? null;
/** The order whose region a port lies in - the Admiralty that answers a protection post there - or null. */
export const orderForRegion = (region) => SEA_ORDER_ESCORTS.find((o) => o.region === region) ?? null;

/** The terms held to their bounds against the convoy's manifest worth: `{ pay: 'flat', pay_flat, legs, lane, bonus_per_deed, deeds_max, order }`. */
/** @param {any} [o] */
export function protectionTermsOf({ lane, legs, payPerLeg, bonusPerDeed = 0, deedsMax = 0, order = null, manifestWorth = 0 } = {}) {
  if (!laneKeyOk(lane)) return { error: 'sea-lane' };
  if (!int(legs) || legs < 1 || legs > T['seaProtect.protection.legsMax']) return { error: 'sea-legs' };
  const o = order == null ? null : orderOf(order);
  if (order != null && !o) return { error: 'sea-order' };
  const legMax = Math.max(1, Math.floor(manifestWorth * T['seaProtect.protection.payMaxShare']));
  const per = o ? o.feePerLeg : payPerLeg;
  if (!int(per) || per < 1 || (!o && per > legMax)) return { error: 'sea-pay' };
  const bonus = o ? 0 : Math.min(int(bonusPerDeed) ? bonusPerDeed : 0, T['seaProtect.deed.bonusMax']);
  const deeds = o ? 0 : Math.min(int(deedsMax) ? deedsMax : 0, T['seaProtect.deed.max']);
  return { pay: 'flat', pay_flat: per * legs, legs, lane, bonus_per_deed: bonus, deeds_max: deeds, order: o ? o.key : null, days: Math.floor(CT['seaContract.voyage.maxS'] / DAY_S) * legs };
}
/** The escrow: the legs' pay plus every bounty the terms could owe (A's rule). */
export const protectionEscrowOf = (terms) => (terms ? terms.pay_flat + terms.bonus_per_deed * terms.deeds_max : 0);

/** A PROTECTION POSTED: by a guild (postRun's ranks or a grant) or a convoy master (character); the order's ship is
 *  hired at the post (holder `ai`, no accept), a player's or a guild's hull waits for the accept. */
/** @param {any} [o] */
export function seaProtectionOk({ posterKind = 'guild', posterId, rank = null, grant = null, convoyId, lane, legs, payPerLeg, bonusPerDeed = 0, deedsMax = 0, order = null, manifestWorth = 0, nowS, open = 0, budget = Infinity, held = false, guest = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (guest) return { error: 'sea-account' };
  if (held) return { error: 'sea-held' };
  if (posterKind !== 'guild' && posterKind !== 'character') return { error: 'sea-poster' };
  if (typeof posterId !== 'string' || !posterId) return { error: 'sea-poster' };
  if (posterKind === 'guild' && !seaMay(rank, 'postRun', grant)) return { error: 'sea-rank' };
  if (open >= (posterKind === 'guild' ? CT['seaContract.guildPosts.max'] : CT['seaContract.posts.max'])) return { error: 'sea-posts-full' };
  if (!seaIdOk(convoyId)) return { error: 'sea-convoy' };
  const terms = protectionTermsOf({ lane, legs, payPerLeg, bonusPerDeed, deedsMax, order, manifestWorth });
  if ('error' in terms) return terms;
  const escrow = protectionEscrowOf(terms);
  if (escrow > budget) return { error: 'sea-budget' };
  const ai = terms.order != null;
  return {
    kind: PROTECTION_KIND, poster_kind: posterKind, poster_id: posterId, convoy_id: convoyId, post: null, terms, escrow, collateral: 0,
    holder_kind: ai ? 'ai' : null, holder_id: ai ? terms.order : null,
    accept_by: nowS + CT['seaContract.accept.s'], complete_by: ai ? nowS + terms.days * DAY_S : null, state: ai ? SEA_STATE.accepted : SEA_STATE.posted, posted_at: nowS, accepted_at: ai ? nowS : null,
  };
}

/** A PLAYER CAPTAIN accepts: A's accept, never on their own convoy, never a guild at war with the poster's (5.7). */
/** @param {any} [o] */
export function seaProtectionAcceptOk({ contract, holder, holderGuild = null, master = null, nowS, holds = 0, bars = [], wars = [], held = false, guest = false } = {}) {
  if (!contract || contract.kind !== PROTECTION_KIND) return { error: 'sea-kind' };
  if (contract.holder_kind === 'ai') return { error: 'sea-state' };
  const posterGuild = contract.poster_kind === 'guild' ? contract.poster_id : null;
  if (!seaEnemyOk(holderGuild, posterGuild, wars, nowS)) return { error: 'sea-enemy' };
  return seaAcceptOk({ contract, holder, now: nowS, holds, master, bars, held, guest });
}

/** A GUILD accepts as a guild (3.1): an Officer's power, naming a member captain; the row's holder the GUILD, the captain beside. */
/** @param {any} [o] */
export function seaGuildProtectionAcceptOk({ contract, guildId, rank, grant = null, captain, nowS, holds = 0, bars = [], wars = [], held = false, guest = false } = {}) {
  if (!contract || contract.kind !== PROTECTION_KIND) return { error: 'sea-kind' };
  if (contract.holder_kind === 'ai') return { error: 'sea-state' };
  if (typeof guildId !== 'string' || !guildId) return { error: 'sea-guild' };
  if (!seaMay(rank, 'postRun', grant)) return { error: 'sea-rank' };
  if (!seaHolderOk(captain)) return { error: 'sea-holder' };
  if (contract.poster_kind === 'guild' && contract.poster_id === guildId) return { error: 'sea-own-guild' };
  if (!seaEnemyOk(guildId, contract.poster_kind === 'guild' ? contract.poster_id : null, wars, nowS)) return { error: 'sea-enemy' };
  const j = seaAcceptOk({ contract, holder: captain, now: nowS, holds, master: null, bars, held, guest });
  if ('error' in j) return j;
  return { ...j, holder_kind: 'guild', holder_id: guildId, captain };
}

/** THE GUILD'S CUT (3.1): a guild-held contract's pay to the treasury, the captain's cut of it as a share line. */
export const seaGuildCutOk = (pct) => int(pct) && pct <= T['seaProtect.guildCut.max'];
/** @param {any} pays @param {any} [o] */
export function seaGuildCutRows(pays, { captain, cutPct = T['seaProtect.guildCut.default'] } = {}) {
  if (!seaHolderOk(captain) || !seaGuildCutOk(cutPct)) return pays;
  const out = [];
  for (const p of pays) {
    if (p.to_kind === 'guild' && (p.kind === 'pay' || p.kind === 'bonus')) {
      const cut = Math.floor((p.amount * cutPct) / 100);
      if (p.amount - cut > 0) out.push({ ...p, amount: p.amount - cut });
      if (cut > 0) out.push({ to_kind: 'character', to_id: captain, amount: cut, kind: 'share' });
    } else out.push(p);
  }
  return out;
}

/** DONE: the legs sailed (the convoy's witnessed arrivals, one a leg) - the hub's `arr` receipts counted. */
export const seaProtectionLegsDone = (contract, arrivals = 0) => !!contract && contract.kind === PROTECTION_KIND && (contract.state === SEA_STATE.accepted || contract.state === SEA_STATE.underway) && int(arrivals) && arrivals >= (contract.terms?.legs ?? Infinity);

/** THE STATEMENTS: A's split with the deeds on the receipts; a guild holder's pay to the treasury less the captain's cut; an order's fee to the crown's burn. */
export function seaProtectionVerdictPays(c, verdict, { receipts = [], captain = null, cutPct = T['seaProtect.guildCut.default'], tithePct = 0, duesPct = 0, port = null, guild = null } = {}) {
  const deeds = escortBonusOf({ ...c, holder_id: c?.holder_kind === 'guild' ? captain : c?.holder_id }, receipts).deeds;
  const rows = seaVerdictPays(c, verdict, { tithePct, duesPct, port, guild, bonusDeeds: deeds, cargoWorth: 0 });
  if (c?.holder_kind === 'ai') return rows.map((p) => (p.to_kind === 'ai' ? { ...p, to_kind: 'burn', to_id: null, kind: 'tax' } : p));
  return c?.holder_kind === 'guild' ? seaGuildCutRows(rows, { captain, cutPct }) : rows;
}
export const seaProtectionStep = (c, act) => seaTransition(c?.state, act);
