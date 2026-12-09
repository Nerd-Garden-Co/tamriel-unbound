// @ts-check
// GUILD-SEA-C (GUILD-SEA-PLAN 3.4): GUILD UNDERWRITING - a guild with the Guildmaster's `underwrite` power stands a
// RESERVE (treasury gold escrowed into sea_reserves), sets a premium RATE and LISTS itself at ports; a captain buying a
// cargo policy picks an underwriter (the office's fifth is the competitor, B3's law untouched); the premium lands in the
// reserve less the tax; a verified claim pays from the reserve up to the policy's worth; a reserve that cannot pay marks
// a DEFAULT - the shortfall a line, the guild's standing down, no new policy until the reserve covers every open one
// (SOLVENCY: reserve >= open worth x the share). Owner D10 default: open to every guild that stands the least reserve.
// Pure: the service moves the gold by these answers.
import { SEA_PROTECT_TUNABLES as T } from './seaProtectTunables.js';
import { SEA_CONTRACT_TUNABLES as CT, seaHolderOk } from './seaContractLaw.js';
import { SEA_BOOK_TUNABLES as BT, seaMay, seaPolicyInForce } from './seaGuildBookLaw.js';

const DAY_S = 86_400;
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** SOLVENCY: the reserve covers the open policies' worth at the share. */
export const seaSolvencyOk = (reserve, openWorth, share = T['seaProtect.solvency']) => int(reserve) && int(openWorth) && reserve >= Math.ceil(openWorth * share);
/** The worth a reserve could still underwrite at the share. */
export const seaUnderwriteRoom = (reserve, openWorth, share = T['seaProtect.solvency']) => Math.max(0, Math.floor((Math.max(0, reserve) - Math.ceil(Math.max(0, openWorth) * share)) / share));

/** THE RESERVE PUT (the Guildmaster's): treasury gold into the reserve, whole, bounded by the treasury. */
/** @param {any} [o] */
export function seaReservePutOk({ rank, gold, reserve = 0, treasury = 0, held = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (held) return { error: 'sea-held' };
  if (!seaMay(rank, 'underwrite')) return { error: 'sea-rank' };
  if (!int(gold) || gold < 1) return { error: 'sea-gold' };
  if (gold > treasury) return { error: 'sea-budget' };
  return { gold, reserve: reserve + gold };
}
/** THE RESERVE TAKEN BACK: never below what the open policies need. */
/** @param {any} [o] */
export function seaReserveTakeOk({ rank, gold, reserve = 0, openWorth = 0, held = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (held) return { error: 'sea-held' };
  if (!seaMay(rank, 'underwrite')) return { error: 'sea-rank' };
  if (!int(gold) || gold < 1) return { error: 'sea-gold' };
  if (gold > reserve) return { error: 'sea-reserve-short' };
  if (!seaSolvencyOk(reserve - gold, openWorth)) return { error: 'sea-insolvent' };
  return { gold, reserve: reserve - gold };
}

/** THE STANDING (sea_reputation at guild scale): policies honoured and defaulted; past the bar the guild lists nothing. */
export const seaUnderwriteStandingEmpty = () => ({ honoured: 0, defaulted: 0, shortfall: 0, last_at: 0 });
export function seaUnderwriteStandingApply(standing, { honoured = 0, defaulted = 0, shortfall = 0, nowS = 0 } = {}) {
  const s = { ...seaUnderwriteStandingEmpty(), ...(standing ?? {}) };
  return { honoured: s.honoured + honoured, defaulted: s.defaulted + defaulted, shortfall: s.shortfall + shortfall, last_at: nowS };
}
export const seaUnderwriteBarred = (standing) => (standing?.defaulted ?? 0) >= T['seaProtect.standing.defaultBar'];

/** THE LISTING: the Guildmaster sets the rate and lists at ports; refused unlisted below the least reserve, insolvent, or barred. */
/** @param {any} [o] */
export function seaUnderwriterOk({ rank, ratePct, reserve = 0, openWorth = 0, standing = null, held = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (held) return { error: 'sea-held' };
  if (!seaMay(rank, 'underwrite')) return { error: 'sea-rank' };
  if (!int(ratePct) || ratePct < T['seaProtect.premium.minPct'] || ratePct > T['seaProtect.premium.maxPct']) return { error: 'sea-rate' };
  if (reserve < T['seaProtect.reserve.min']) return { error: 'sea-reserve-min' };
  if (!seaSolvencyOk(reserve, openWorth)) return { error: 'sea-insolvent' };
  if (seaUnderwriteBarred(standing)) return { error: 'sea-defaulted' };
  return { rate: ratePct, reserve, listed: true };
}

/** THE PREMIUM at an underwriter's rate: the worth's share, rounded up, a gold at least (the office's is B3's seaPremiumOf). */
export const seaUnderwritePremium = (worth, ratePct) => Math.max(1, Math.ceil((Math.max(0, worth) * ratePct) / 100));

/**
 * A POLICY UNDERWRITTEN BY A GUILD: B3's policy shape with the underwriter named; the premium at the guild's rate; the
 * guild must be listed, solvent for the new worth too, and not barred. `underwriter` = `{ guild_id, rate, reserve, openWorth, listed, standing }`.
 */
/** @param {any} [o] */
export function seaUnderwrittenPolicyOk({ holder, convoyId = null, worth, days = BT['seaBook.policy.daysMax'], nowS, open = 0, gold = Infinity, underwriter, held = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (held) return { error: 'sea-held' };
  if (!seaHolderOk(holder)) return { error: 'sea-holder' };
  if (!int(worth) || worth < 1) return { error: 'sea-worth' };
  if (open >= BT['seaBook.policy.max']) return { error: 'sea-policies-max' };
  const u = underwriter && typeof underwriter === 'object' ? underwriter : null;
  if (!u || typeof u.guild_id !== 'string' || !u.guild_id || u.listed !== true) return { error: 'sea-underwriter' };
  if (!int(u.rate) || u.rate < T['seaProtect.premium.minPct'] || u.rate > T['seaProtect.premium.maxPct']) return { error: 'sea-underwriter' };
  if (seaUnderwriteBarred(u.standing)) return { error: 'sea-underwriter' };
  if (!seaSolvencyOk(u.reserve ?? 0, (u.openWorth ?? 0) + worth)) return { error: 'sea-underwriter-room' };
  const term = int(days) && days >= 1 ? Math.min(days, BT['seaBook.policy.daysMax']) : BT['seaBook.policy.daysMax'];
  const premium = seaUnderwritePremium(worth, u.rate);
  if (gold < premium) return { error: 'sea-short' };
  return { holder, convoy_id: convoyId, worth, premium, rate: u.rate, underwriter: u.guild_id, written_at: nowS, in_force_at: nowS + BT['seaBook.policy.settleS'], expires: nowS + term * DAY_S, state: 'open' };
}

/** THE PREMIUM'S STATEMENTS: into the guild's reserve less the market tax (the burn); nothing minted. */
export function seaPremiumRows(policy) {
  const tax = Math.floor((policy.premium * CT['seaContract.tax.pct']) / 100);
  const rows = [];
  if (policy.premium - tax > 0) rows.push({ to_kind: 'reserve', to_id: policy.underwriter, amount: policy.premium - tax, kind: 'pay' });
  if (tax > 0) rows.push({ to_kind: 'burn', to_id: null, amount: tax, kind: 'tax' });
  return rows;
}

/**
 * THE CLAIM against a guild's reserve: B3's causes (the sea, AI pirates; a player-caused loss nothing), the policy in
 * force; paid from the reserve up to the worth, the shortfall a DEFAULT line the standing keeps. Answers
 * `{ ok, why?, paid, shortfall, defaulted, rows }`.
 */
/** @param {any} policy @param {any} [o] */
export function seaUnderwriteClaim(policy, { cause, atS, lostWorth = policy?.worth ?? 0, reserve = 0 } = {}) {
  if (!seaPolicyInForce(policy, atS)) return { ok: false, why: 'sea-policy-lapsed', paid: 0, shortfall: 0, defaulted: false, rows: [] };
  if (cause !== 'sea' && cause !== 'ai_pirates') return { ok: false, why: 'sea-policy-cause', paid: 0, shortfall: 0, defaulted: false, rows: [] };
  const owed = Math.max(0, Math.min(policy.worth, Math.floor(lostWorth)));
  const paid = Math.max(0, Math.min(owed, int(reserve) ? reserve : 0));
  const shortfall = owed - paid;
  const rows = paid > 0 ? [{ to_kind: 'character', to_id: policy.holder, amount: paid, kind: 'pay', from_kind: 'reserve', from_id: policy.underwriter }] : [];
  return { ok: true, paid, shortfall, defaulted: shortfall > 0, rows };
}

/** A claim refused or defaulted may be DISPUTED within the day (owner Q11: a moderator reviews, through mod_cases). */
export const seaUnderwriteDisputeOk = (claimedAt, nowS) => Number.isFinite(claimedAt) && Number.isFinite(nowS) && nowS - claimedAt <= T['seaProtect.claim.disputeS'];

/** The underwriters a captain may pick from at a port: listed, solvent for the worth, not barred - cheapest first. */
export function seaUnderwritersFor(listings, worth) {
  return (Array.isArray(listings) ? listings : [])
    .filter((u) => u && u.listed === true && typeof u.guild_id === 'string' && !seaUnderwriteBarred(u.standing) && seaSolvencyOk(u.reserve ?? 0, (u.openWorth ?? 0) + (int(worth) ? worth : 0)))
    .map((u) => ({ guild_id: u.guild_id, rate: u.rate, premium: seaUnderwritePremium(int(worth) ? worth : 0, u.rate), honoured: u.standing?.honoured ?? 0 }))
    .sort((a, b) => a.premium - b.premium || b.honoured - a.honoured || a.guild_id.localeCompare(b.guild_id));
}
