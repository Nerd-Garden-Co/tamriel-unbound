// @ts-check
// BUNDLE-B3-9 (design bundle spec 05 sections 2, 10; 04 section 9.4; 06 PV-016): ECONOMY RECONCILIATION - the gold
// invariant over a reconciled interval (closing = opening + authorized faucets - authorized sinks; transfers net
// zero; escrow counted), regional faucets capped per period, the interval balance REPORT a zero-discrepancy gate
// reads, the delayed aggregated GAZETTE (never a live route, never an account), and the SEASON PERIODS scored 3/2/1
// so off-hours capping cannot run away. B0's spike law moved into src; the hosts are the admin route + the chronicle.
import { tune } from './bundleTunables.js';

export const reconcileOn = () => tune('contests.bundle.economy.RECONCILE_ON') > 0;
const H_MS = 3_600_000;

/** @typedef {{ accounts: Map<string, number>, escrow: number, faucets: number, sinks: number, opening: number, faucetSpent: Map<string, number>, periodId: number }} Gold */
/** A ledger opened on the seed balances; the opening is what reconciliation measures against. @param {readonly (readonly [string, number])[]} seed @returns {Gold} */
export function newGold(seed, periodId = 0) {
  const accounts = new Map(seed.map(([a, n]) => [a, Math.max(0, Math.floor(n))]));
  return { accounts, escrow: 0, faucets: 0, sinks: 0, opening: [...accounts.values()].reduce((s, n) => s + n, 0), faucetSpent: new Map(), periodId };
}
const bal = (g, a) => g.accounts.get(a) ?? 0;
const whole = (n) => Number.isSafeInteger(n) && n > 0;
/** A TRANSFER nets zero (2): the same gold debited and credited; an empty purse pays nothing. */
export function transfer(g, from, to, n) {
  if (!whole(n) || bal(g, from) < n || from === to) return false;
  g.accounts.set(from, bal(g, from) - n);
  g.accounts.set(to, bal(g, to) + n);
  return true;
}
/** What a regional faucet may still pay this period (the budget a NPC-funded contract must fit whole). */
export const faucetRoom = (g, region, cap = tune('contests.bundle.economy.REGION_FAUCET_CAP')) => Math.max(0, Math.floor(cap) - (g.faucetSpent.get(`${region}|${g.periodId}`) ?? 0));
/** A regional FAUCET pays up to its cap per period, never beyond (the cap = REGION_FAUCET_CAP unless the caller names one). Answers the gold paid. */
export function faucet(g, region, to, ask, cap = tune('contests.bundle.economy.REGION_FAUCET_CAP')) {
  if (!(ask > 0)) return 0;
  const key = `${region}|${g.periodId}`;
  const spent = g.faucetSpent.get(key) ?? 0;
  const paid = Math.min(Math.floor(ask), Math.max(0, Math.floor(cap) - spent));
  if (paid <= 0) return 0;
  g.faucetSpent.set(key, spent + paid);
  g.faucets += paid;
  g.accounts.set(to, bal(g, to) + paid);
  return paid;
}
/** A SINK leaves the economy (a fee, an NPC charter rent); an empty purse pays nothing. */
export function sink(g, from, n) {
  if (!whole(n) || bal(g, from) < n) return false;
  g.accounts.set(from, bal(g, from) - n);
  g.sinks += n;
  return true;
}
/** Gold LOCKED into escrow still counts as the economy's (a contract's reward or collateral). */
export function lock(g, from, n) {
  if (!whole(n) || bal(g, from) < n) return false;
  g.accounts.set(from, bal(g, from) - n);
  g.escrow += n;
  return true;
}
/** Escrow RELEASED to a purse; never more than the escrow holds. */
export function release(g, to, n) {
  if (!whole(n) || g.escrow < n) return false;
  g.escrow -= n;
  g.accounts.set(to, bal(g, to) + n);
  return true;
}
/** A new faucet period: the caps start again (REGION_FAUCET_CAP per region per period). */
export function nextPeriod(g) { g.periodId += 1; }
export const closing = (g) => [...g.accounts.values()].reduce((s, n) => s + n, 0) + g.escrow;
/** THE INVARIANT (2): closing = opening + faucets - sinks, nothing negative. */
export const reconciled = (g) => closing(g) === g.opening + g.faucets - g.sinks && g.escrow >= 0 && [...g.accounts.values()].every((n) => n >= 0);

/**
 * THE INTERVAL REPORT (10): per currency the opening, the faucets, the sinks, the closing and the discrepancy; the
 * gate G3' wants every discrepancy 0. Pure over the ledgers it is handed (gold here; marks/silver ride the same shape).
 * @param {Record<string, Gold>} ledgers @param {{ fromMs: number, toMs: number }} span
 */
export function intervalReport(ledgers, { fromMs, toMs }) {
  const rows = Object.entries(ledgers).map(([currency, g]) => {
    const c = closing(g);
    const want = g.opening + g.faucets - g.sinks;
    return { currency, opening: g.opening, faucets: g.faucets, sinks: g.sinks, escrow: g.escrow, closing: c, discrepancy: c - want };
  });
  return { fromMs, toMs, rows, zeroDiscrepancy: rows.every((r) => r.discrepancy === 0) };
}

// ── the gazette (05 section 10; 04 section 7): delayed, aggregated, redacted ──
/** What the gazette publishes, the spec's list. */
export const GAZETTE_CATEGORIES = Object.freeze(['production', 'repairs', 'attrition', 'extraction', 'traded_volume', 'median_prices', 'npc_purchases', 'sources_sinks', 'shortages', 'destruction', 'war_losses', 'chronicle']);
/** The fields a gazette row may never carry (never a live route, never an account identity). */
export const GAZETTE_REDACTED = Object.freeze(['account', 'accountId', 'route', 'position', 'px', 'custodian', 'owner']);
/** @typedef {{ category: string, region: number|null, value: number, atMs: number, note?: string }} GazetteInput */
/**
 * The rows a reader may see at `nowMs`: aggregated per (category, region) over the inputs older than GAZETTE_DELAY_H,
 * the redacted fields dropped, newest first. An unknown category is not published.
 * @param {readonly (GazetteInput & Record<string, unknown>)[]} inputs @param {number} nowMs
 */
export function gazette(inputs, nowMs) {
  const delay = tune('contests.bundle.economy.GAZETTE_DELAY_H') * H_MS;
  const agg = new Map();
  for (const r of inputs) {
    if (!GAZETTE_CATEGORIES.includes(r.category) || !(nowMs - r.atMs >= delay)) continue;
    const key = `${r.category}|${r.region ?? 'bay'}`;
    const row = agg.get(key) ?? { category: r.category, region: r.region ?? null, value: 0, n: 0, latestMs: -Infinity };
    row.value += Number.isFinite(r.value) ? r.value : 0;
    row.n += 1;
    row.latestMs = Math.max(row.latestMs, r.atMs);
    agg.set(key, row);
  }
  return [...agg.values()].sort((a, b) => b.latestMs - a.latestMs || (a.category < b.category ? -1 : a.category > b.category ? 1 : 0) || (a.region ?? -1) - (b.region ?? -1));
}
/** A row's keys checked against the redaction list - the server's publish gate. @param {Record<string, unknown>} row */
export const redacted = (row) => Object.keys(row).every((k) => !GAZETTE_REDACTED.includes(k));

// ── the season periods (04 section 9.4) ──
/** The period a clock falls in (fixed SEASON_PERIOD_H periods from the season's start). */
export const periodOf = (seasonStartMs, nowMs) => Math.max(0, Math.floor((nowMs - seasonStartMs) / (tune('contests.bundle.parcel.SEASON_PERIOD_H') * H_MS)));
/**
 * PLACEMENT POINTS: the sides by score, 3/2/1 to the first three, ties to the lower side index, a side that scored
 * nothing places nowhere; cumulative totals are never used.
 * @param {readonly number[]} scores
 */
export function seasonPoints(scores) {
  const pts = [tune('contests.bundle.parcel.SEASON_PTS_1'), tune('contests.bundle.parcel.SEASON_PTS_2'), tune('contests.bundle.parcel.SEASON_PTS_3')];
  const order = scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a] || a - b);
  const out = scores.map(() => 0);
  order.forEach((i, k) => { out[i] = scores[i] > 0 ? pts[Math.min(k, pts.length - 1)] : 0; });
  return out;
}
/** A season's standing: points summed over the periods; the standings reset with the season, never a charter (5). @param {readonly (readonly number[])[]} periods */
export const seasonStanding = (periods) => periods.reduce((acc, p) => seasonPoints(p).map((x, i) => (acc[i] ?? 0) + x), /** @type {number[]} */ ([]));
