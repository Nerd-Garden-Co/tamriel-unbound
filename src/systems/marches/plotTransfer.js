// @ts-check
// MARCH-1: A PLOT'S TRANSFER, ITS DISPUTE AND THE STATEMENTS - a gift by the owner's
// word, a sale at a price the buyer posts, a guild hall passed to another guild by both masters; the prior owner
// recorded; a dispute within the day of a reclaim or a transfer opens a mod_cases row for a moderator (the verdict
// stands, as the sea lanes' do); every statement sums to what went in, nothing minted.
import { MARCH_PLOT_TUNABLES as T } from './marchesTunables.js';
import { PLOT_STATE, plotActorOk, plotOwnerOk, plotDepositOf, plotUnpaidOf } from './plotLaw.js';
import { holderAccount } from '../../net/sea/seaContractLaw.js';

export const PLOT_TRANSFER_KINDS = Object.freeze(['gift', 'sale', 'guild']);
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/**
 * A TRANSFER judged: an active plot alone; a gift or a sale by its character owner to another account's character (never
 * one's own other character - a plot is the account's); a guild hall by the giving guild's master to the taking guild's
 * master; the taker under the same caps a claim reads; a price inside the bound. Answers the row's new owner, the
 * buyer's outlay (the price and the bond the taker posts anew) and the prior owner.
 */
/** @param {any} [o] */
export function plotTransferOk({ plot, kind, by, to, price = 0, rank = null, toRank = null, toCounts = {}, toBarredUntil = null, nowDay } = {}) {
  if (!PLOT_TRANSFER_KINDS.includes(kind)) return { error: 'plot-kind' };
  if (!plot || plot.state !== PLOT_STATE.active) return { error: 'plot-state' };
  if (!plotOwnerOk(plot.owner_kind, to)) return { error: 'plot-owner' };
  if (plot.owner_kind === 'character') {
    if (kind === 'guild') return { error: 'plot-kind' };
    if (!plotActorOk(plot, by, null, 0)) return { error: 'plot-owner' };
    if (holderAccount(to) === holderAccount(plot.owner_id)) return { error: 'plot-self' };
    if ((toCounts.march ?? 0) >= T['marches.plots.perCharacter'] || (toCounts.account ?? 0) >= T['marches.plots.perAccount']) return { error: 'plot-full' };
  } else {
    if (kind !== 'guild') return { error: 'plot-kind' };
    if (!(Number.isSafeInteger(rank) && rank === 0) || !(Number.isSafeInteger(toRank) && toRank === 0)) return { error: 'plot-rank' };
    if (to === plot.owner_id) return { error: 'plot-self' };
    if ((toCounts.guild ?? 0) >= T['marches.plots.perGuild']) return { error: 'plot-full' };
  }
  if (!int(price) || price > T['marches.plots.sale.max'] || (kind !== 'sale' && price !== 0)) return { error: 'plot-price' };
  if (kind === 'sale' && price < 1) return { error: 'plot-price' };
  if (Number.isFinite(toBarredUntil) && int(nowDay) && nowDay < toBarredUntil) return { error: 'plot-barred' };
  const deposit = plotDepositOf(plot.size);
  return { ok: true, kind, owner_id: to, prior_owner: plot.owner_id, price, outlay: price + deposit, deposit };
}

/**
 * THE STATEMENTS of a verdict, each `{ to_kind, to_id, amount, kind }`: a release sends the bond home; a reclaim spends
 * the unpaid days of it and sends the rest home; a transfer returns the giver's bond and pays a sale's price less the
 * tax; the tax burns. Sums to the bond (and the buyer's outlay) exactly.
 */
export function plotVerdictPays(plot, verdict, { nowDay = plot?.paid_through_day ?? 0, price = 0 } = {}) {
  const rows = [];
  const line = (to_kind, to_id, amount, kind) => { if (amount > 0) rows.push({ to_kind, to_id, amount, kind }); };
  const k = plot.owner_kind, owner = plot.owner_id, bond = plot.deposit ?? 0;
  switch (verdict) {
    case 'release':
      line(k, owner, bond, 'deposit_return');
      return rows;
    case 'reclaim': {
      const spent = plotUnpaidOf(plot, nowDay);
      line('burn', null, spent, 'upkeep');
      line(k, owner, bond - spent, 'deposit_return');
      return rows;
    }
    case 'transfer': {
      const tax = Math.floor((price * T['marches.plots.tax.pct']) / 100);
      line(k, owner, bond, 'deposit_return');
      line(k, owner, price - tax, 'price');
      line('burn', null, tax, 'tax');
      return rows;
    }
    default:
      line(k, owner, bond, 'refund');
      return rows;
  }
}

/** A dispute stands within the day of a reclaim or a transfer (the prior owner's word); unsettled past the second day the verdict stands. */
export const plotDisputeOk = (plot, now) => !!plot && Number.isFinite(plot.verdict_at) && ['reclaim', 'transfer'].includes(plot.verdict) && now - plot.verdict_at <= T['marches.plots.dispute.s'];
export const plotDisputeStands = (disputedAt, now) => Number.isFinite(disputedAt) && now - disputedAt <= T['marches.plots.disputeSettle.s'];
