// @ts-check
// GUILD-SEA-C (GUILD-SEA-PLAN 3.2): GUILD-POSTED BOUNTIES on NAMED AI pirates - the pirate's seed id from the naval wire's
// `s` row, the gold escrowed from the treasury at the post, paid on the relay-signed receipt of her end (sunk or taken),
// to whichever captain ended her; PvE everywhere. The harbour board's own bounty kind stands untouched beside it.
// Player pirates are phase D's `wanted` board behind the hold. Pure: the service moves the gold by these answers.
import { SEA_PROTECT_TUNABLES as T } from './seaProtectTunables.js';
import { seaPaySplit, seaHolderOk } from './seaContractLaw.js';
import { seaMay } from './seaGuildBookLaw.js';
import { deedReceiptOf, DEED_KINDS_ENDED } from './seaEscortReceipts.js';

export const SEA_BOUNTY_STATE = Object.freeze({ posted: 'posted', paid: 'paid', withdrawn: 'withdrawn', expired: 'expired' });
const int = (n) => Number.isSafeInteger(n) && n >= 0;
const DAY_S = 86_400;

/** The pirate a bounty names: `{ seed, name?, classId? }` as the wire's row says her. */
export function bountyPirateOf(raw) {
  const p = raw && typeof raw === 'object' ? /** @type {any} */ (raw) : null;
  if (!p || typeof p.seed !== 'string' || !p.seed || p.seed.length > 64) return null;
  return { seed: p.seed, name: typeof p.name === 'string' ? p.name.slice(0, 48) : '', classId: int(p.classId) ? p.classId : null };
}

/** A BOUNTY POSTED by the guild (an Officer's power - postRun's ranks, a grant), the gold bounded, escrowed from the treasury. */
/** @param {any} [o] */
export function seaBountyOk({ guildId, rank, grant = null, pirate, gold, nowS, open = 0, budget = Infinity, held = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (held) return { error: 'sea-held' };
  if (typeof guildId !== 'string' || !guildId) return { error: 'sea-guild' };
  if (!seaMay(rank, 'postRun', grant)) return { error: 'sea-rank' };
  if (open >= T['seaProtect.bounty.open']) return { error: 'sea-posts-full' };
  const p = bountyPirateOf(pirate);
  if (!p) return { error: 'sea-pirate' };
  if (!int(gold) || gold < T['seaProtect.bounty.base'] || gold > T['seaProtect.bounty.max']) return { error: 'sea-bounty' };
  if (gold > budget) return { error: 'sea-budget' };
  return { guild_id: guildId, pirate_seed: p.seed, pirate_name: p.name, pirate_class: p.classId, gold, escrow: gold, posted_at: nowS, expires: nowS + T['seaProtect.bounty.days'] * DAY_S, state: SEA_BOUNTY_STATE.posted };
}
export const seaBountyOpen = (b, nowS) => !!b && b.state === SEA_BOUNTY_STATE.posted && Number.isFinite(nowS) && nowS <= b.expires;

/** A CLAIM: the receipt of her end, in the claimant's name, while the bounty stands - `{ ok }` or `{ ok: false, why }`. */
/** @param {any} [o] */
export function seaBountyClaimOk({ bounty, receipt, holder, nowS } = {}) {
  if (!seaHolderOk(holder)) return { ok: false, why: 'sea-holder' };
  if (!seaBountyOpen(bounty, nowS)) return { ok: false, why: 'sea-state' };
  const r = deedReceiptOf(receipt);
  if (!r) return { ok: false, why: 'sea-receipt' };
  if (!DEED_KINDS_ENDED.includes(r.kind)) return { ok: false, why: 'sea-receipt' };
  if (r.ship !== bounty.pirate_seed) return { ok: false, why: 'sea-wrong-ship' };
  if (r.by !== holder) return { ok: false, why: 'sea-not-yours' };
  if (r.at < bounty.posted_at || r.at > bounty.expires) return { ok: false, why: 'sea-receipt-late' };
  return { ok: true, kind: r.kind };
}

/** THE STATEMENTS of a bounty paid: the claimant less the tax and the port's tithe; nothing minted. */
export function seaBountyPays(bounty, holder, { tithePct = 0, port = null } = {}) {
  const split = seaPaySplit({ escrow: bounty.escrow, tithePct, duesPct: 0 });
  const rows = [];
  const line = (to_kind, to_id, amount, kind) => { if (amount > 0) rows.push({ to_kind, to_id, amount, kind }); };
  line('character', holder, split.pay, 'pay');
  line('burn', null, split.tax, 'tax');
  line('place', port, split.tithe, 'tithe');
  line('guild', bounty.guild_id, bounty.escrow - split.pay - split.tax - split.tithe, 'refund');
  return rows;
}
/** Withdrawn or lapsed: the escrow home to the treasury. */
export const seaBountyHome = (bounty) => (bounty?.escrow > 0 ? [{ to_kind: 'guild', to_id: bounty.guild_id, amount: bounty.escrow, kind: 'refund' }] : []);
export const seaBountyExpired = (b, nowS) => !!b && b.state === SEA_BOUNTY_STATE.posted && nowS > b.expires;
