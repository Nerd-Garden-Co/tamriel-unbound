// @ts-check
// MARCH-1: THE PLOT LAW - a claimable plot in a march (or wherever the owner offers
// one), in player size and guild size, as the pure twin both ends read: the sizes, the state ring, a claim judged, the
// upkeep and its prepayment, the abandonment ring with a visible notice at every step (never a silent overnight
// loss), the reclaim and the release. Claims are server-authoritative: the service keeps the one row and moves the
// gold by these answers; nothing here moves gold. Building on a plot is M2-13's; plotBuildOk is its seam.
import { MARCH_PLOT_TUNABLES as T } from './marchesTunables.js';
import { WRIT_ID_RE, WRIT_RID_RE } from '../../net/writLaw.js';
import { SEA_HOLDER_RE, holderAccount } from '../../net/sea/seaContractLaw.js';

export const PLOT_SIZES = Object.freeze(['player', 'guild']);
/** What each size is: who may hold it and its footprint in plot units (MARCH-0/2 lay the units out). */
export const PLOT_SIZE_ROWS = Object.freeze({
  player: Object.freeze({ ownerKind: 'character', units: 1, deposit: 'marches.plots.deposit.player', upkeep: 'marches.plots.upkeep.player' }),
  guild: Object.freeze({ ownerKind: 'guild', units: 4, deposit: 'marches.plots.deposit.guild', upkeep: 'marches.plots.upkeep.guild' }),
});
export const PLOT_OWNER = Object.freeze(['character', 'guild']);
export const PLOT_STATE = Object.freeze({ available: 'available', active: 'active', delinquent: 'delinquent', grace: 'grace', reclaimable: 'reclaimable' });
/** The states an owner stands in. */
export const PLOT_OWNED = Object.freeze([PLOT_STATE.active, PLOT_STATE.delinquent, PLOT_STATE.grace, PLOT_STATE.reclaimable]);
/** The acts, and the state each leaves the row in (`pay` and `transfer` keep the owner's standing active). */
export const PLOT_ACTS = Object.freeze({
  claim: Object.freeze({ from: [PLOT_STATE.available], to: PLOT_STATE.active }),
  pay: Object.freeze({ from: [PLOT_STATE.active, PLOT_STATE.delinquent, PLOT_STATE.grace, PLOT_STATE.reclaimable], to: PLOT_STATE.active }),
  release: Object.freeze({ from: [PLOT_STATE.active, PLOT_STATE.delinquent, PLOT_STATE.grace], to: PLOT_STATE.available }),
  reclaim: Object.freeze({ from: [PLOT_STATE.reclaimable], to: PLOT_STATE.available }),
  transfer: Object.freeze({ from: [PLOT_STATE.active], to: PLOT_STATE.active }),
});
export const PLOT_PAY_KINDS = Object.freeze(['deposit_return', 'deposit_forfeit', 'upkeep', 'price', 'tax', 'refund']);
export const PLOT_ID_RE = WRIT_ID_RE;
/** A guild owner is its id as the guild rows carry it. */
export const GUILD_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export const PLOT_RID_RE = WRIT_RID_RE;
export const plotIdOk = (id) => typeof id === 'string' && PLOT_ID_RE.test(id);
export const plotRidOk = (rid) => typeof rid === 'string' && PLOT_RID_RE.test(rid);
export const plotSizeOk = (s) => typeof s === 'string' && PLOT_SIZES.includes(s);
/** A character owner is `<account>:<character>` (the sea law's holder); a guild owner its id. */
export const plotOwnerOk = (kind, id) => (kind === 'character' ? typeof id === 'string' && SEA_HOLDER_RE.test(id) : kind === 'guild' ? typeof id === 'string' && GUILD_ID_RE.test(id) : false);
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** The next state for `act` from `state`, or null for an act the state does not take. */
export function plotTransition(state, act) {
  const a = PLOT_ACTS[act];
  return a && a.from.includes(state) ? a.to : null;
}
export const plotDepositOf = (size) => (plotSizeOk(size) ? T[PLOT_SIZE_ROWS[size].deposit] : 0);
export const plotUpkeepPerDay = (size) => (plotSizeOk(size) ? T[PLOT_SIZE_ROWS[size].upkeep] : 0);
/** The upkeep for `days` of a size: whole days, never past the prepayment cap. */
export const plotUpkeepOf = (size, days) => (int(days) ? Math.min(days, T['marches.plots.prepay.maxDays']) * plotUpkeepPerDay(size) : 0);

/**
 * A CLAIM judged: the plot available and of the size asked, the claimant of the size's kind (a guild claims through
 * an officer or the master), the holdings under the caps, the claimant not barred from this plot, the bond in hand.
 * `counts` = { march, account, guild } the claimant's plots now; `barredUntil` the day a reclaim barred them to.
 */
/** @param {any} [o] */
export function plotClaimOk({ plot, size, ownerKind, ownerId, by = null, rank = null, nowDay, counts = {}, barredUntil = null, held = false, guest = false } = {}) {
  if (guest) return { error: 'plot-account' };
  if (held) return { error: 'plot-held' };
  if (!plot || plot.state !== PLOT_STATE.available) return { error: 'plot-state' };
  if (!plotSizeOk(size) || plot.size !== size) return { error: 'plot-size' };
  if (PLOT_SIZE_ROWS[size].ownerKind !== ownerKind || !plotOwnerOk(ownerKind, ownerId)) return { error: 'plot-owner' };
  if (ownerKind === 'guild' && !(Number.isSafeInteger(rank) && rank <= T['marches.plots.guild.rankMax'])) return { error: 'plot-rank' };
  if (!int(nowDay)) return { error: 'plot-clock' };
  if (ownerKind === 'character') {
    if ((counts.march ?? 0) >= T['marches.plots.perCharacter']) return { error: 'plot-full' };
    if ((counts.account ?? 0) >= T['marches.plots.perAccount']) return { error: 'plot-full' };
  } else if ((counts.guild ?? 0) >= T['marches.plots.perGuild']) return { error: 'plot-full' };
  if (Number.isFinite(barredUntil) && nowDay < barredUntil) return { error: 'plot-barred' };
  return { ok: true, state: PLOT_STATE.active, owner_kind: ownerKind, owner_id: ownerId, claimed_by: by ?? ownerId, deposit: plotDepositOf(size), paid_through_day: nowDay, claimed_day: nowDay, notice: null };
}

/** THE ABANDONMENT RING from the day paid through: active -> delinquent (graceDays) -> grace (reclaimDays) -> reclaimable. */
export function plotUpkeepState(paidThroughDay, nowDay) {
  if (!int(nowDay) || !int(paidThroughDay) || nowDay <= paidThroughDay) return PLOT_STATE.active;
  const late = nowDay - paidThroughDay;
  if (late <= T['marches.plots.graceDays']) return PLOT_STATE.delinquent;
  if (late <= T['marches.plots.graceDays'] + T['marches.plots.reclaimDays']) return PLOT_STATE.grace;
  return PLOT_STATE.reclaimable;
}
/** The day a reclaimable plot may be freed: the hold past the ring's end. */
export const plotReclaimDay = (paidThroughDay) => paidThroughDay + T['marches.plots.graceDays'] + T['marches.plots.reclaimDays'] + T['marches.plots.reclaimHoldDays'];
/** The ring stepped on `nowDay`: the row's new state and the VISIBLE notice word (null while nothing changed). */
export function plotLapseStep(plot, nowDay) {
  if (!plot || !PLOT_OWNED.includes(plot.state)) return { state: plot?.state ?? null, notice: null };
  const state = plotUpkeepState(plot.paid_through_day, nowDay);
  return state === plot.state ? { state, notice: null } : { state, notice: state === PLOT_STATE.active ? null : state };
}
/** A PAYMENT judged: the owner (or a guild officer) pays whole days forward from the later of today and the day paid through, under the prepayment cap. */
/** @param {any} [o] */
export function plotPayOk({ plot, by, days, nowDay, rank = null } = {}) {
  if (!plot || !PLOT_OWNED.includes(plot.state)) return { error: 'plot-state' };
  if (!plotActorOk(plot, by, rank, T['marches.plots.guild.rankMax'])) return { error: 'plot-owner' };
  if (!int(days) || days < 1) return { error: 'plot-days' };
  if (!int(nowDay)) return { error: 'plot-clock' };
  const from = Math.max(nowDay, plot.paid_through_day);
  const ahead = from + days - nowDay;
  if (ahead > T['marches.plots.prepay.maxDays']) return { error: 'plot-prepay' };
  return { ok: true, gold: days * plotUpkeepPerDay(plot.size), paid_through_day: from + days, state: PLOT_STATE.active };
}
/** Whether `by` acts for the plot: its character owner (any character of the owning account acts for the account's plot), or a guild member at the rank. */
export function plotActorOk(plot, by, rank, rankMax) {
  if (!plot || typeof by !== 'string' || !by) return false;
  if (plot.owner_kind === 'character') return holderAccount(plot.owner_id) === holderAccount(by);
  return Number.isSafeInteger(rank) && rank <= rankMax;
}
/** A RELEASE judged: the owner gives the plot up before the ring ends; the bond comes home less nothing. */
/** @param {any} [o] */
export function plotReleaseOk({ plot, by, rank = null } = {}) {
  if (!plot || plotTransition(plot.state, 'release') == null) return { error: 'plot-state' };
  if (!plotActorOk(plot, by, rank, T['marches.plots.guild.rankMax'])) return { error: 'plot-owner' };
  return { ok: true, state: PLOT_STATE.available, prior_owner: plot.owner_id };
}
/** A RECLAIM judged (the service's sweep): a reclaimable plot past its hold day is freed, the prior owner barred from it. */
export function plotReclaimOk(plot, nowDay) {
  if (!plot || plot.state !== PLOT_STATE.reclaimable) return { error: 'plot-state' };
  if (!int(nowDay) || nowDay < plotReclaimDay(plot.paid_through_day)) return { error: 'plot-early' };
  return { ok: true, state: PLOT_STATE.available, prior_owner: plot.owner_id, barred_until: nowDay + T['marches.plots.abandonBarDays'], unpaid_days: nowDay - plot.paid_through_day };
}
/** M2-13's seam: building stands on an ACTIVE plot for its owner (a guild's at the build rank); the structures are M2-13's. */
/** @param {any} plot @param {any} [o] */
export function plotBuildOk(plot, { by, rank = null } = {}) {
  if (!plot || plot.state !== PLOT_STATE.active) return { ok: false, why: 'plot-state' };
  if (!plotActorOk(plot, by, rank, T['marches.plots.guild.buildRankMax'])) return { ok: false, why: 'plot-owner' };
  return { ok: true, why: null };
}
/** The days of a plot's bond as upkeep: the unpaid days a reclaim spends, capped at the bond. */
export const plotUnpaidOf = (plot, nowDay) => Math.min(plot?.deposit ?? 0, Math.max(0, (nowDay - (plot?.paid_through_day ?? nowDay))) * plotUpkeepPerDay(plot?.size));
