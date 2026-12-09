// @ts-check
// Cargo runs and charters: a run's collateral is the manifest's worth, and a charter hires a captain's hull by the day, never moving the title.
// Pure: the service's batch moves the gold by these answers.
import { SEA_STATE, SEA_CONTRACT_TUNABLES as CT, seaAcceptOk, seaTransition, seaVerdictPays, seaWitnessOk, seaHolderOk, seaIdOk } from './seaContractLaw.js';
import { SEA_BOOK_TUNABLES as T, seaMay, seaWarehouseGoodOk } from './seaGuildBookLaw.js';

export const RUN_KIND = 'cargo_run';
export const CHARTER_KIND = 'charter';
const DAY_S = 86_400;
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** A manifest `{ good: units }` as the row keeps it: lawful goods the house keeps, whole units, the total bounded. */
export function seaManifestOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'sea-manifest' };
  /** @type {Record<string, number>} */ const out = {};
  let units = 0;
  for (const [id, n] of Object.entries(raw)) {
    if (!seaWarehouseGoodOk(id) || !int(n) || n < 1) return { error: 'sea-manifest' };
    out[id] = n; units += n;
  }
  if (!units || units > T['seaBook.run.unitsMax']) return { error: 'sea-manifest' };
  return { manifest: out, units };
}

/** A RUN POSTED by the guild: the row in A's shape, or `{ error }`. `worth` the manifest's worth at the port today. */
/** @param {any} [o] */
export function seaRunOk({ guildId, rank, grant = null, manifest, from, to, pay, worth, nowS, open = 0, budget = Infinity, held = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (held) return { error: 'sea-held' };
  if (typeof guildId !== 'string' || !guildId) return { error: 'sea-guild' };
  if (!seaMay(rank, 'postRun', grant)) return { error: 'sea-rank' };
  if (open >= CT['seaContract.guildPosts.max']) return { error: 'sea-posts-full' };
  const m = seaManifestOf(manifest);
  if ('error' in m) return m;
  if (typeof from !== 'string' || !from || typeof to !== 'string' || !to || from === to) return { error: 'sea-ports' };
  if (!int(worth)) return { error: 'sea-worth' };
  const payMax = Math.max(1, Math.floor((worth * T['seaBook.run.payMaxPct']) / 100));
  if (!int(pay) || pay < 1 || pay > payMax) return { error: 'sea-run-pay' };
  if (pay > budget) return { error: 'sea-budget' };
  const collateral = Math.min(worth, Math.floor(worth * CT['seaContract.collateral.maxX']));
  if (collateral > pay * CT['seaContract.trap.escrowX']) return { error: 'sea-trap' };
  return {
    kind: RUN_KIND, poster_kind: 'guild', poster_id: guildId, convoy_id: null, post: null,
    terms: { pay: 'flat', pay_flat: pay, days: Math.floor(CT['seaContract.voyage.maxS'] / DAY_S), manifest: m.manifest, units: m.units, from_port: from, to_port: to, worth },
    escrow: pay, collateral, accept_by: nowS + CT['seaContract.accept.s'], state: SEA_STATE.posted, posted_at: nowS,
  };
}

/** A RUN ACCEPTED: A's accept law, and never a rank that posts in the guild (contractPaidMay's rule - no run to an alt's own purse). */
/** @param {any} [o] */
export function seaRunAcceptOk({ contract, holder, nowS, holds = 0, holderRank = null, holderGrant = null, bars = [], gold = Infinity, held = false, guest = false } = {}) {
  if (!contract || contract.kind !== RUN_KIND) return { error: 'sea-kind' };
  if (holderRank != null && seaMay(holderRank, 'postRun', holderGrant)) return { error: 'sea-own-guild' };
  const j = seaAcceptOk({ contract, holder, now: nowS, holds, master: null, bars, held, guest });
  if ('error' in j) return j;
  if (gold < contract.collateral) return { error: 'sea-short' };
  return j;
}

/** THE DELIVERY: the units of each good handed at the destination's office at least the arrive share, the hub's witness. */
/** @param {any} [o] */
export function seaRunDeliveredOk({ contract, handed = {}, port, witness = null } = {}) {
  if (!contract || contract.kind !== RUN_KIND) return { ok: false, why: 'sea-kind' };
  if (contract.state !== SEA_STATE.accepted && contract.state !== SEA_STATE.underway) return { ok: false, why: 'sea-state' };
  if (port !== contract.terms.to_port) return { ok: false, why: 'sea-not-in-port' };
  const share = CT['seaContract.arrive.share'];
  for (const [id, n] of Object.entries(contract.terms.manifest)) if ((int(handed[id]) ? handed[id] : 0) < Math.ceil(n * share)) return { ok: false, why: 'sea-short-cargo' };
  if (witness) { const w = seaWitnessOk(witness); if (!w.ok) return w; return { ok: true, members: w.members }; }
  return { ok: true, members: [] };
}

/** The statements of a run's verdict: A's split, the poster the guild (its refund), the holder's dues to the holder's guild. */
export const seaRunVerdictPays = (c, verdict, o = {}) => seaVerdictPays(c, verdict, { port: c?.terms?.to_port ?? null, cargoWorth: c?.terms?.worth ?? 0, ...o });
export const seaRunStep = (c, act) => seaTransition(c?.state, act);

/** A CHARTER: the guild hires `vessel` (the captain's hull, the title untouched) for `days` at `wage` a day, escrowed. */
/** @param {any} [o] */
export function seaCharterOk({ guildId, rank, grant = null, captain, vessel, wage, days, nowS, open = 0, budget = Infinity, held = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (held) return { error: 'sea-held' };
  if (typeof guildId !== 'string' || !guildId) return { error: 'sea-guild' };
  if (!seaMay(rank, 'charter', grant)) return { error: 'sea-rank' };
  if (open >= CT['seaContract.guildPosts.max']) return { error: 'sea-posts-full' };
  if (!seaHolderOk(captain)) return { error: 'sea-holder' };
  if (!int(vessel)) return { error: 'sea-vessel' };
  if (!int(wage) || wage < 1 || wage > T['seaBook.charter.wageMax']) return { error: 'sea-charter' };
  if (!int(days) || days < 1 || days > T['seaBook.charter.daysMax']) return { error: 'sea-charter' };
  const escrow = wage * days;
  if (escrow > budget) return { error: 'sea-budget' };
  return {
    kind: CHARTER_KIND, poster_kind: 'guild', poster_id: guildId, convoy_id: null, post: null, offered_to: captain,
    terms: { pay: 'wage', wage_per_day: wage, days, vessel }, escrow, collateral: 0,
    accept_by: nowS + CT['seaContract.accept.s'], state: SEA_STATE.posted, posted_at: nowS,
  };
}
/** The title deed never moves by a charter (5.1): pinned so no later arm can read a charter as a transfer. */
export const seaCharterTitleMoves = () => false;
/** A charter done when its days are served (the captain sailed the term) - the hub's witness is the guild's own convoy's. */
export const seaCharterServedOk = (c, nowS) => !!c && c.kind === CHARTER_KIND && (c.state === SEA_STATE.accepted || c.state === SEA_STATE.underway) && Number.isFinite(c.accepted_at) && nowS >= c.accepted_at + c.terms.days * DAY_S;
export const seaCharterVerdictPays = (c, verdict, o = {}) => seaVerdictPays(c, verdict, o);
export const seaRunIdOk = seaIdOk;
