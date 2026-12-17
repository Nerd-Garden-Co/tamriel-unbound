// @ts-check
// The sea contract law: the one object between accounts the service keeps, as a pure twin both ends read.
// Nothing here moves gold: the service's batch does, by these answers.
import { WRIT_S, WRIT_OPS_MAX, WRIT_ID_RE, WRIT_RID_RE } from '../writLaw.js';
import { MARKET_TAX_PCT } from '../marketLaw.js';
import { CONTRACTS_MAX } from '../../systems/naval/harbourBoard.js';
import { WAGE_PER_DAY } from '../../systems/naval/v2/crewPay.js';
import { seaCutoverText } from './seaCutover.js';
import { t } from '../../systems/textManager.js';

const DAY_S = 86_400;
export const SEA_CONTRACT_TUNABLES = Object.freeze({
  'seaContract.accept.s': WRIT_S,                 // a post unanswered lapses with the writs' seven days
  'seaContract.voyage.maxS': 2 * DAY_S,           // a voyage underway past this fails through nobody's act
  'seaContract.sail.byS': DAY_S,                  // a convoy that never sails after the accept lets its posts go
  'seaContract.holds.max': CONTRACTS_MAX,         // the harbour board's own bound on what one hand holds
  'seaContract.posts.max': 10,
  'seaContract.guildPosts.max': 20,
  'seaContract.ops.perHour': WRIT_OPS_MAX,
  'seaContract.wage.maxX': 10,                    // a wage a day at most this many times the hall's
  'seaContract.shares.maxPct': 50,
  'seaContract.escort.payMaxShare': 0.3,          // of the manifest's worth
  'seaContract.bonus.max': 85,                    // a deed's bounty: the hunt's own pay
  'seaContract.deeds.max': 10,
  'seaContract.flat.max': 5000,
  'seaContract.collateral.maxX': 1.15,            // the haulers' 110-115 % rule: no collateral trap
  'seaContract.trap.escrowX': 2,
  'seaContract.arrive.share': 0.75,
  'seaContract.portReach.px': 1,
  'seaContract.arr.windowS': 120,
  'seaContract.witness.min': 2,
  'seaContract.grace.ms': 60_000,                 // a holder gone this long past the plan's hold has abandoned
  'seaContract.dispute.s': DAY_S,
  'seaContract.disputeSettle.s': 2 * DAY_S,
  'seaContract.abandon.barWeeks': 4,
  'seaContract.abandon.bar30d': 3,
  'seaContract.abandon.decayDays': 14,
  'seaContract.tax.pct': MARKET_TAX_PCT,
  'seaContract.tithe.capPalace': 10,
  'seaContract.tithe.capCrown': 15,
  'seaContract.dues.maxPct': 20,                  // owner Q10: a number to tune, never signed
  'seaContract.war.declareGold': 25_000,          // owner Q10: phase D reads it from here
});
const T = SEA_CONTRACT_TUNABLES;

export const SEA_KINDS = Object.freeze(['crew_post', 'marine', 'escort', 'convoy_master', 'cargo_run', 'charter', 'protection', 'patrol', 'supply', 'underwrite', 'ransom']);
/** Phase A's four: the rest are rows the later phases open. */
export const SEA_KINDS_OPEN = Object.freeze(['crew_post', 'marine', 'escort', 'convoy_master']);
export const SEA_POSTER = Object.freeze(['character', 'guild', 'place']);
export const SEA_HOLDER = Object.freeze(['character', 'guild', 'ai']);
export const SEA_PAY = Object.freeze({ wage: 'wage', shares: 'shares', flat: 'flat' });
export const SEA_STATE = Object.freeze({ posted: 'posted', accepted: 'accepted', underway: 'underway', done: 'done', failed: 'failed', abandoned: 'abandoned', withdrawn: 'withdrawn', expired: 'expired', disputed: 'disputed' });
export const SEA_CLOSED = Object.freeze([SEA_STATE.done, SEA_STATE.failed, SEA_STATE.abandoned, SEA_STATE.withdrawn, SEA_STATE.expired]);
/** The acts, and the state each leaves the row in. */
export const SEA_ACTS = Object.freeze({
  accept: Object.freeze({ from: [SEA_STATE.posted], to: SEA_STATE.accepted }),
  go: Object.freeze({ from: [SEA_STATE.accepted], to: SEA_STATE.underway }),
  done: Object.freeze({ from: [SEA_STATE.accepted, SEA_STATE.underway], to: SEA_STATE.done }),
  fail: Object.freeze({ from: [SEA_STATE.accepted, SEA_STATE.underway], to: SEA_STATE.failed }),
  abandon: Object.freeze({ from: [SEA_STATE.accepted, SEA_STATE.underway], to: SEA_STATE.abandoned }),
  withdraw: Object.freeze({ from: [SEA_STATE.posted, SEA_STATE.accepted], to: SEA_STATE.withdrawn }),
  expire: Object.freeze({ from: [SEA_STATE.posted, SEA_STATE.accepted], to: SEA_STATE.expired }),
  dispute: Object.freeze({ from: [SEA_STATE.done, SEA_STATE.failed, SEA_STATE.abandoned], to: SEA_STATE.disputed }),
  settle: Object.freeze({ from: [SEA_STATE.disputed], to: SEA_STATE.done }),
});
export const SEA_PAY_KINDS = Object.freeze(['pay', 'bonus', 'tax', 'tithe', 'dues', 'share', 'collateral_return', 'collateral_forfeit', 'refund']);
export const SEA_ID_RE = WRIT_ID_RE;
export const SEA_RID_RE = WRIT_RID_RE;
/** A holder is an account AND a character: crewSigns' rule, so one account's characters count as one. */
export const SEA_HOLDER_RE = /^[A-Za-z0-9_-]{1,64}:[A-Za-z0-9_-]{1,64}$/;
export const holderAccount = (holder) => (typeof holder === 'string' ? holder.slice(0, holder.indexOf(':')) : '');

export const seaKindOk = (k) => typeof k === 'string' && SEA_KINDS_OPEN.includes(k);
export const seaIdOk = (id) => typeof id === 'string' && SEA_ID_RE.test(id);
export const seaRidOk = (rid) => typeof rid === 'string' && SEA_RID_RE.test(rid);
export const seaHolderOk = (h) => typeof h === 'string' && SEA_HOLDER_RE.test(h);
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** The next state for `act` from `state`, or null for an act the state does not take. */
export function seaTransition(state, act) {
  const a = SEA_ACTS[act];
  return a && a.from.includes(state) ? a.to : null;
}

/**
 * THE TERMS a kind takes - `{ pay: wage|shares|flat, wage_per_day?, shares_pct?, pay_flat?, days?, bonus_per_deed?,
 * deeds_max?, post? }` - held to the bounds (5.3) against `manifestWorth` (an escort's cap). Answers the terms as the
 * row keeps them, or `{ error }`.
 */
export function seaTermsOf(kind, raw, { manifestWorth = 0 } = {}) {
  if (!seaKindOk(kind)) return { error: 'sea-kind' };
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? /** @type {any} */ (raw) : {};
  const pay = r.pay === SEA_PAY.shares ? SEA_PAY.shares : r.pay === SEA_PAY.flat ? SEA_PAY.flat : SEA_PAY.wage;
  const days = int(r.days) && r.days >= 1 ? Math.min(r.days, Math.floor(T['seaContract.voyage.maxS'] / DAY_S) + 1) : 1;
  /** @type {any} */ const out = { pay, days };
  if (kind === 'marine' && pay !== SEA_PAY.shares) return { error: 'sea-terms' };
  if (pay === SEA_PAY.wage) {
    if (!int(r.wage_per_day) || r.wage_per_day < 1 || r.wage_per_day > WAGE_PER_DAY * T['seaContract.wage.maxX']) return { error: 'sea-pay' };
    out.wage_per_day = r.wage_per_day;
  } else if (pay === SEA_PAY.shares) {
    if (!int(r.shares_pct) || r.shares_pct < 1 || r.shares_pct > T['seaContract.shares.maxPct']) return { error: 'sea-pay' };
    out.shares_pct = r.shares_pct;
  } else {
    const cap = kind === 'escort' ? Math.max(1, Math.floor(manifestWorth * T['seaContract.escort.payMaxShare'])) : T['seaContract.flat.max'];
    if (!int(r.pay_flat) || r.pay_flat < 1 || r.pay_flat > cap) return { error: 'sea-pay' };
    out.pay_flat = r.pay_flat;
  }
  if (kind === 'escort') {
    out.bonus_per_deed = int(r.bonus_per_deed) ? Math.min(r.bonus_per_deed, T['seaContract.bonus.max']) : 0;
    out.deeds_max = int(r.deeds_max) ? Math.min(r.deeds_max, T['seaContract.deeds.max']) : 0;
  }
  if (kind === 'crew_post') { if (typeof r.post !== 'string' || !r.post) return { error: 'sea-post' }; out.post = r.post; }
  return out;
}

/** The poster's escrow at the post: a wage's days, a flat pay, an escort's bounties; shares escrow nothing (the prize pays). */
export function seaEscrowOf(terms) {
  if (!terms) return 0;
  const base = terms.pay === SEA_PAY.wage ? terms.wage_per_day * terms.days : terms.pay === SEA_PAY.flat ? terms.pay_flat : 0;
  return base + (terms.bonus_per_deed ?? 0) * (terms.deeds_max ?? 0);
}

/** A POST judged (1.2 POST, 5.2, 5.3): the row's shape, or `{ error }`. `open` the poster's open posts. */
/** @param {any} [o] */
export function seaPostOk({ kind, posterKind, posterId, terms, now, open = 0, collateral = 0, manifestWorth = 0, convoyId = null, held = false, guest = false } = {}) {
  if (guest) return { error: 'sea-account' };
  if (held) return { error: 'sea-held' };
  if (!seaKindOk(kind)) return { error: 'sea-kind' };
  if (posterKind !== 'character' && posterKind !== 'guild') return { error: 'sea-poster' };
  if (typeof posterId !== 'string' || !posterId) return { error: 'sea-poster' };
  if (open >= (posterKind === 'guild' ? T['seaContract.guildPosts.max'] : T['seaContract.posts.max'])) return { error: 'sea-posts-full' };
  if (kind !== 'convoy_master' && !seaIdOk(convoyId)) return { error: 'sea-convoy' };
  const tm = seaTermsOf(kind, terms, { manifestWorth });
  if ('error' in tm) return tm;
  const escrow = seaEscrowOf(tm);
  if (!int(collateral)) return { error: 'sea-collateral' };
  if (collateral > Math.floor(manifestWorth * T['seaContract.collateral.maxX'])) return { error: 'sea-collateral' };
  if (collateral > escrow * T['seaContract.trap.escrowX']) return { error: 'sea-trap' };
  return { kind, poster_kind: posterKind, poster_id: posterId, convoy_id: convoyId, post: tm.post ?? null, terms: tm, escrow, collateral, accept_by: now + T['seaContract.accept.s'], state: SEA_STATE.posted, posted_at: now };
}

/** An ACCEPT judged (1.2 ACCEPT, 1.7, 5.6): `holder` `<account>:<character>`, `master` the convoy master's holder id. */
/** @param {any} [o] */
export function seaAcceptOk({ contract, holder, now, holds = 0, master = null, bars = [], held = false, guest = false } = {}) {
  if (guest) return { error: 'sea-account' };
  if (held) return { error: 'sea-held' };
  if (!contract || contract.state !== SEA_STATE.posted) return { error: 'sea-state' };
  if (!seaHolderOk(holder)) return { error: 'sea-holder' };
  if (now > contract.accept_by) return { error: 'sea-expired' };
  if (holds >= T['seaContract.holds.max']) return { error: 'sea-holds-full' };
  if (master && holderAccount(master) === holderAccount(holder)) return { error: 'sea-own-convoy' };
  if (contract.poster_kind === 'character' && holderAccount(contract.poster_id) === holderAccount(holder)) return { error: 'sea-own-convoy' };
  if (bars.includes(contract.poster_id)) return { error: 'sea-barred' };
  return { ok: true, state: SEA_STATE.accepted, accepted_at: now, complete_by: now + T['seaContract.voyage.maxS'] };
}

/**
 * THE WITNESS (1.3, S74): the master's `arr` and at least `min` members' for one plan heard in the port's room inside
 * the window, and every named checkpoint within reach of the port's pixel.
 */
/** @param {any} [o] */
export function seaWitnessOk({ arr = [], master, holder, portPx, positions = {}, min = T['seaContract.witness.min'], reach = T['seaContract.portReach.px'], at = 0, window = T['seaContract.arr.windowS'] } = {}) {
  const inWindow = arr.filter((a) => a && Number.isFinite(a.at) && Math.abs(a.at - at) <= window);
  const ids = new Set(inWindow.map((a) => a.id));
  if (!ids.has(master)) return { ok: false, why: 'sea-no-master' };
  if (ids.size - 1 < min) return { ok: false, why: 'sea-no-witness' };
  for (const who of [master, holder]) {
    const p = positions[who];
    if (!p || Math.abs(p.x - portPx.x) > reach || Math.abs(p.y - portPx.y) > reach) return { ok: false, why: 'sea-not-in-port' };
  }
  return { ok: true, members: [...ids] };
}

/** The verdict a voyage ends in from what the hub saw: `arr` witnessed is done; the convoy lost is failed; the
 *  holder gone past the grace or down before `arr` is abandoned; the clock out through nobody's act is failed. */
/** @param {any} [o] */
export function seaVerdictOf({ witnessed = false, lost = false, holderLeft = false, holderGoneMs = 0, now, completeBy } = {}) {
  if (witnessed) return 'done';
  if (holderLeft || holderGoneMs > T['seaContract.grace.ms']) return 'abandon';
  if (lost || (Number.isFinite(completeBy) && now > completeBy)) return 'fail';
  return null;
}

/** The pay-out split of a done verdict: escrow to the holder less the tax, the port's tithe and the guild's dues. */
export function seaPaySplit({ escrow = 0, taxPct = T['seaContract.tax.pct'], tithePct = 0, duesPct = 0 } = {}) {
  const tax = Math.floor((escrow * taxPct) / 100);
  const tithe = Math.floor((escrow * Math.min(tithePct, T['seaContract.tithe.capCrown'])) / 100);
  const dues = Math.floor((escrow * Math.min(duesPct, T['seaContract.dues.maxPct'])) / 100);
  return { pay: Math.max(0, escrow - tax - tithe - dues), tax, tithe, dues };
}

/**
 * THE STATEMENTS of a verdict (1.2 DONE/FAILED/ABANDONED/WITHDRAWN/EXPIRED): each `{ to_kind, to_id, amount, kind }`,
 * nothing minted - the escrow and the collateral go home or across, the tax to the burn. `ports` the port's tithe side.
 */
export function seaVerdictPays(contract, verdict, { tithePct = 0, duesPct = 0, port = null, guild = null, bonusDeeds = 0, cargoWorth = 0 } = {}) {
  const c = contract;
  const rows = [];
  const line = (to_kind, to_id, amount, kind) => { if (amount > 0) rows.push({ to_kind, to_id, amount, kind }); };
  const poster = [c.poster_kind, c.poster_id], holder = [c.holder_kind ?? 'character', c.holder_id];
  const bonus = Math.min(bonusDeeds, c.terms?.deeds_max ?? 0) * (c.terms?.bonus_per_deed ?? 0);
  switch (verdict) {
    case 'done': {
      const split = seaPaySplit({ escrow: c.escrow - (c.terms?.bonus_per_deed ?? 0) * (c.terms?.deeds_max ?? 0), tithePct, duesPct });
      line(holder[0], holder[1], split.pay, 'pay');
      line(holder[0], holder[1], bonus, 'bonus');
      line('burn', null, split.tax, 'tax');
      line('place', port, split.tithe, 'tithe');
      line('guild', guild, split.dues, 'dues');
      line(poster[0], poster[1], c.escrow - split.pay - bonus - split.tax - split.tithe - split.dues, 'refund');
      line(holder[0], holder[1], c.collateral, 'collateral_return');
      return rows;
    }
    case 'fail':
      line(poster[0], poster[1], c.escrow, 'refund');
      line(holder[0], holder[1], c.collateral, 'collateral_return');
      return rows;
    case 'abandon': {
      const forfeit = Math.min(c.collateral, cargoWorth);
      line(poster[0], poster[1], c.escrow, 'refund');
      line(poster[0], poster[1], forfeit, 'collateral_forfeit');
      line(holder[0], holder[1], c.collateral - forfeit, 'collateral_return');
      return rows;
    }
    default:
      line(poster[0], poster[1], c.escrow, 'refund');
      line(holder[0], holder[1], c.collateral, 'collateral_return');
      return rows;
  }
}

/** A dispute stands within the day of a verdict (5.5); unsettled past the second day the verdict stands. */
export const seaDisputeOk = (contract, now) => !!contract && SEA_ACTS.dispute.from.includes(contract.state) && Number.isFinite(contract.closed_at) && now - contract.closed_at <= T['seaContract.dispute.s'];
export const seaDisputeStands = (disputedAt, now) => Number.isFinite(disputedAt) && now - disputedAt <= T['seaContract.disputeSettle.s'];

// ── REPUTATION (5.4): per character, abandons decaying a fortnight at a time
export const seaRepEmpty = () => ({ done: 0, failed: 0, abandoned: 0, disputed: 0, last_at: 0, abandons: [] });
export function seaRepApply(rep, verdict, now, poster = null) {
  const r = { ...(rep ?? seaRepEmpty()), abandons: [...(rep?.abandons ?? [])], last_at: now };
  if (verdict === 'done') r.done += 1;
  else if (verdict === 'fail') r.failed += 1;
  else if (verdict === 'abandon') { r.abandoned += 1; r.abandons.push({ at: now, poster }); }
  else if (verdict === 'dispute') r.disputed += 1;
  return r;
}
export const seaRepDecayed = (rep, now) => Math.max(0, (rep?.abandoned ?? 0) - Math.floor(Math.max(0, now - (rep?.last_at ?? now)) / (T['seaContract.abandon.decayDays'] * DAY_S)));
/** The posters whose posts this holder is barred from now, and whether every collateral post is. */
export function seaRepBars(rep, now) {
  const recent = (rep?.abandons ?? []).filter((a) => now - a.at <= T['seaContract.abandon.barWeeks'] * 7 * DAY_S);
  const month = (rep?.abandons ?? []).filter((a) => now - a.at <= 30 * DAY_S).length;
  return { posters: [...new Set(recent.map((a) => a.poster).filter(Boolean))], collateral: month >= T['seaContract.abandon.bar30d'] };
}
export const seaRepLine = (rep) => t('sea.rep.line', '{done, plural, one {# voyage} other {# voyages}}, {abandoned} abandoned', { done: rep?.done ?? 0, abandoned: rep?.abandoned ?? 0 });

export const SEA_CONTRACT_TEXT = Object.freeze({
  kind: (k) => ({ crew_post: t('sea.kind.crewPost', 'Crew post'), marine: t('sea.kind.marine', 'Marine'), escort: t('sea.kind.escort', 'Escort captain'), convoy_master: t('sea.kind.convoyMaster', 'Convoy master') })[k] ?? k,
  state: (s) => ({ posted: t('sea.state.posted', 'Posted'), accepted: t('sea.state.accepted', 'Signed'), underway: t('sea.state.underway', 'Under way'), done: t('sea.state.done', 'Done'), failed: t('sea.state.failed', 'Lost to the sea'), abandoned: t('sea.state.abandoned', 'Abandoned'), withdrawn: t('sea.state.withdrawn', 'Withdrawn'), expired: t('sea.state.expired', 'Lapsed'), disputed: t('sea.state.disputed', 'Disputed') })[s] ?? s,
  pay: (terms) => (terms?.pay === SEA_PAY.shares ? t('sea.pay.shares', '{pct}% of the take', { pct: terms.shares_pct }) : terms?.pay === SEA_PAY.flat ? t('sea.pay.flat', '{gold} gold for the run', { gold: terms.pay_flat }) : t('sea.pay.wage', '{gold} gold a day', { gold: terms?.wage_per_day ?? 0 })),
  commission: () => t('sea.office.commission', 'King\'s Commission'),
  commissionHeld: (crown) => t('sea.office.commissionHeld', 'You sail under {crown}\'s commission.', { crown }),
  commissionWords: (crown, days) => t('sea.office.commissionWords', '{crown}\'s commission against its rivals\' shipping for {days}.', { crown, days }),
  commissionBought: (crown, days) => t('sea.office.commissionBought', '{crown}\'s commission is yours for {days}: its rivals\' ships are your prizes in {crown}\'s eyes - their own crowns still call it piracy.', { crown, days }),
  refusal: (why) => ({
    'sea-cutover': seaCutoverText(), 'sea-kind': t('sea.refuse.kind', 'No such post is offered.'), 'sea-pay': t('sea.refuse.pay', 'That pay is outside the articles.'), 'sea-trap': t('sea.refuse.trap', 'The collateral asked is more than the post is worth.'),
    'sea-collateral': t('sea.refuse.collateral', 'The collateral asked is more than the cargo.'), 'sea-posts-full': t('sea.refuse.postsFull', 'You have as many posts open as the office allows.'),
    'sea-holds-full': t('sea.refuse.holdsFull', 'You hold as many contracts as the office allows.'), 'sea-own-convoy': t('sea.refuse.ownConvoy', 'Nobody signs on to their own convoy.'),
    'sea-barred': t('sea.refuse.barred', 'That master will not take you on again yet.'), 'sea-expired': t('sea.refuse.expired', 'The post lapsed.'), 'sea-state': t('sea.refuse.state', 'The contract is not open to that.'),
    'sea-account': t('sea.refuse.account', 'Registered accounts alone may hold a contract.'), 'sea-held': t('sea.refuse.held', 'A held character may hold nothing.'), 'sea-holder': t('sea.refuse.holder', 'No such hand.'),
    'sea-short': t('sea.refuse.short', 'Not enough gold on the record for the escrow.'), 'sea-convoy': t('sea.refuse.convoy', 'That post names no convoy.'), 'sea-no-witness': t('sea.refuse.noWitness', 'The arrival was not witnessed.'),
  })[why] ?? t('sea.refuse.other', 'The harbormaster will not have it.'),
});
