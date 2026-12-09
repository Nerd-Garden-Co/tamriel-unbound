// @ts-check
// NAVAL-V2 6.3 - SHARES AND WAGES, replacing "no wages" without breaking "Gentle" (shipCrew.js: no desertion). The
// Quartermaster's book: every prize's gold and every cask's sale writes `owed` = the crew's share; paid at any harbour
// office ("Divide the plunder"), the spirits rise; unpaid past SHARES_WEAR_DAYS the sea's wear doubles. A crown port's
// hall signs hands under wage articles instead - a day's gold a hand, the same book. Owed never exceeds the purse by
// law: the office pays what it can, the rest stays owed. Off: the book takes nothing and wears nothing.
import { SEA_DECAY_S } from '../shipCrew.js';

export const CREW_SHARE = 0.2;
export const CREW_SHARE_NO_QM = 0.25;
export const SHARES_PAID_LIFT = 8;
export const SHARES_WEAR_DAYS = 7;
export const SHARES_WEAR_K = 2;
export const WAGE_PER_DAY = 2;
export const ARTICLES = Object.freeze({ shares: 'shares', wage: 'wage' });
/** What a hall offers by its port: the crowns' halls wage articles, a freeport's or a haven's shares. */
export const articlesOfPort = ({ crown = false } = {}) => (crown ? ARTICLES.wage : ARTICLES.shares);
/** The crew's share of a take: the Quartermaster argues the captain up to 0.8 of it. */
export const crewShareOf = (quartermaster) => (quartermaster ? CREW_SHARE : CREW_SHARE_NO_QM);
/** The sea's wear while shares are owed past SHARES_WEAR_DAYS (the wear's seconds divided by this). */
export const wearK = (owedSince, day, on = true) => (on && Number.isFinite(owedSince) && day - owedSince > SHARES_WEAR_DAYS ? SHARES_WEAR_K : 1);
export const seaDecayOf = (k) => SEA_DECAY_S / k;

/**
 * The shares book: `owed` gold, `since` the day the first unpaid gold was written (null: none), `taken` the whole
 * ever written, `paid` the whole ever paid.
 */
export function createSharesBook() {
  const s = { owed: 0, since: null, taken: 0, paid: 0 };
  return {
    get owed() { return s.owed; }, get since() { return s.since; }, get taken() { return s.taken; }, get paid() { return s.paid; },
    /** A take written: `gold` the prize's or the cask's, `quartermaster` whether one keeps the book. Answers the crew's gold. */
    take(gold, { quartermaster = false, day = 0, on = true } = {}) {
      if (!on) return 0;
      const g = Math.max(0, Math.floor(Number(gold) || 0));
      const crew = Math.floor(g * crewShareOf(quartermaster));
      if (crew > 0) { if (s.owed === 0) s.since = day; s.owed += crew; s.taken += crew; }
      return crew;
    },
    /** A day's wages owed for `hands` under wage articles (none for shares hands). */
    wages(hands, { day = 0, on = true } = {}) {
      if (!on) return 0;
      const n = Math.max(0, hands | 0) * WAGE_PER_DAY;
      if (n > 0) { if (s.owed === 0) s.since = day; s.owed += n; s.taken += n; }
      return n;
    },
    /** The office pays what the purse holds: `{ paid, left, lift }` - the lift only when something was paid. */
    payOut(purse, { on = true } = {}) {
      if (!on || s.owed <= 0) return { paid: 0, left: s.owed, lift: 0 };
      const paid = Math.min(s.owed, Math.max(0, Math.floor(Number(purse) || 0)));
      s.owed -= paid; s.paid += paid;
      if (s.owed === 0) s.since = null;
      return { paid, left: s.owed, lift: paid > 0 ? SHARES_PAID_LIFT : 0 };
    },
    /** The wear on spirits now (1, or SHARES_WEAR_K past the days). */
    wearK: (day, on = true) => wearK(s.since, day, on),
    snapshot: () => ({ ...s }),
    restore(r) { s.owed = Math.max(0, Math.floor(Number(r?.owed) || 0)); s.since = Number.isFinite(r?.since) ? r.since : null; s.taken = Math.max(0, Number(r?.taken) || 0); s.paid = Math.max(0, Number(r?.paid) || 0); if (s.owed === 0) s.since = null; },
  };
}
/** The office's "Divide the plunder" row: `{ id, owed, afford, cost }` - greyed with nothing owed. */
export function sharesRow(book, purse) {
  const afford = Math.min(book.owed, Math.max(0, Math.floor(Number(purse) || 0)));
  return { id: 'shares', owed: book.owed, afford, cost: afford, useful: book.owed > 0 };
}
