// @ts-check
// BUNDLE-B3-4 (design bundle spec 05 sections 6, 12.3; 06 PV-017/018): CONTRACTS, ESCROW AND COLLATERAL - eleven
// contract types, the DRAFT -> FUNDED -> OPEN -> ACCEPTED -> IN_PROGRESS -> DELIVERED -> SETTLED machine with its
// side exits (expired, cancelled, failed, disputed, refunded), the issuer's reward locked before listing and the
// contractor's collateral locked only at acceptance (by a disclosed valuation under a published ratio), immutable
// terms under a hash, ONE atomic settlement (reward, fee, maker's share, collateral) a retry never repeats, no payout
// past the locked funds unless an explicit NPC budget faucet, a subjective task settled by mutual confirmation or a
// moderator. The gold moves through reconcile.js's ledger; the escrow refs ride standings.js's book. Pure.
import { tune } from './bundleTunables.js';
import { lock, release, sink, transfer, faucet, faucetRoom } from './reconcile.js';
import { lockEscrow, settleEscrow, refundEscrow } from './standings.js';

export const contractsOn = () => tune('contests.bundle.economy.CONTRACTS_ON') > 0;
const H_MS = 3_600_000;

/** The eleven types (6); `measurable` = the server verifies the condition itself, else mutual confirmation / dispute. */
export const CONTRACT_TYPES = Object.freeze({
  delivery: Object.freeze({ measurable: true }), escort: Object.freeze({ measurable: true }), defensive_service: Object.freeze({ measurable: false }),
  recon: Object.freeze({ measurable: false }), bounty: Object.freeze({ measurable: true }), retrieval: Object.freeze({ measurable: true }),
  siege_service: Object.freeze({ measurable: false }), crafting_commission: Object.freeze({ measurable: true }), procurement: Object.freeze({ measurable: true }),
  reconstruction: Object.freeze({ measurable: true }), ritual_protection: Object.freeze({ measurable: false }),
});
export const STATES = Object.freeze(['draft', 'funded', 'open', 'accepted', 'in_progress', 'delivered', 'settled']);
export const EXITS = Object.freeze(['expired', 'cancelled', 'failed', 'disputed', 'refunded']);
export const REFUSED = Object.freeze({ TYPE: 'type', REWARD: 'reward', COLLATERAL: 'collateral', STATE: 'state', FUNDS: 'funds', SELF: 'self', ELIGIBLE: 'eligible', EXPIRED: 'expired', SETTLED: 'settled', UNVERIFIED: 'unverified' });

const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
/** The terms' hash: the agreed fields in a fixed order, so a changed term is a changed hash (immutable terms). */
export const termsHash = (t) => fnv(['type', 'reward', 'collateral', 'origin', 'destination', 'manifestRef', 'makerId', 'feeRate', 'failurePolicy', 'eligible'].map((k) => `${k}=${JSON.stringify(t[k] ?? null)};`).join(''));

/** @typedef {{ id: string, issuer: string, funded: 'player'|'npc', region: number, contractor: string|null, type: string, terms: Readonly<Record<string, unknown>>, hash: string, reward: number, collateral: number, state: string, version: number, expiresAt: number, settledOnce: boolean, rewardRef: string|null, collateralRef: string|null, proof: string|null, confirmed: Set<string> }} Contract */
/**
 * A DRAFT: a valid type, a whole positive reward, a collateral at most COLLATERAL_MAX_RATIO of the disclosed valuation
 * (a collateral with no valuation is refused), the terms frozen under their hash.
 * @param {{ id: string, issuer: string, type: string, reward: number, collateral?: number, valuation?: number, funded?: 'player'|'npc', region?: number, nowMs: number, expiresH?: number, terms?: Record<string, unknown> }} o
 * @returns {{ ok: true, contract: Contract }|{ ok: false, refused: string }}
 */
export function draftContract({ id, issuer, type, reward, collateral = 0, valuation = 0, funded = 'player', region = 0, nowMs, expiresH = tune('contests.bundle.economy.CONTRACT_EXPIRY_H'), terms = {} }) {
  if (!(type in CONTRACT_TYPES)) return { ok: false, refused: REFUSED.TYPE };
  if (!Number.isSafeInteger(reward) || reward <= 0) return { ok: false, refused: REFUSED.REWARD };
  if (!Number.isSafeInteger(collateral) || collateral < 0 || (collateral > 0 && collateral > Math.floor(valuation * tune('contests.bundle.economy.COLLATERAL_MAX_RATIO')))) return { ok: false, refused: REFUSED.COLLATERAL };
  const t = Object.freeze({ ...terms, type, reward, collateral, feeRate: terms.feeRate ?? tune('contests.bundle.economy.CONTRACT_FEE_RATE'), failurePolicy: terms.failurePolicy ?? 'collateral_to_issuer' });
  return { ok: true, contract: { id, issuer, funded, region, contractor: null, type, terms: t, hash: termsHash(t), reward, collateral, state: 'draft', version: 0, expiresAt: nowMs + expiresH * H_MS, settledOnce: false, rewardRef: null, collateralRef: null, proof: null, confirmed: new Set() } };
}
const step = (c, state) => { c.state = state; c.version += 1; };
/** FUND: the issuer's reward locked before listing (a player from the purse; an NPC contract from the region's capped faucet into escrow); funded -> open. */
export function fundContract(c, gold, escrow) {
  if (c.state !== 'draft') return { ok: false, refused: REFUSED.STATE };
  if (c.funded === 'npc') {
    if (faucetRoom(gold, c.region) < c.reward || faucet(gold, c.region, c.issuer, c.reward) < c.reward) return { ok: false, refused: REFUSED.FUNDS };
  }
  if (!lock(gold, c.issuer, c.reward)) return { ok: false, refused: REFUSED.FUNDS };
  c.rewardRef = lockEscrow(escrow, c.issuer, c.reward);
  step(c, 'funded');
  step(c, 'open');
  return { ok: true };
}
/** ACCEPT: the collateral locked only now; never the issuer, never a contractor the terms exclude, never past expiry; accepted -> in_progress. */
export function acceptContract(c, gold, escrow, by, nowMs) {
  if (c.state !== 'open') return { ok: false, refused: REFUSED.STATE };
  if (nowMs >= c.expiresAt) return { ok: false, refused: REFUSED.EXPIRED };
  if (by === c.issuer) return { ok: false, refused: REFUSED.SELF };
  const eligible = c.terms.eligible;
  if (Array.isArray(eligible) && !eligible.includes(by)) return { ok: false, refused: REFUSED.ELIGIBLE };
  if (c.collateral > 0) {
    if (!lock(gold, by, c.collateral)) return { ok: false, refused: REFUSED.FUNDS };
    c.collateralRef = lockEscrow(escrow, by, c.collateral);
  }
  c.contractor = by;
  step(c, 'accepted');
  step(c, 'in_progress');
  return { ok: true };
}
/** DELIVERED: a measurable type carries the server's proof ref; a subjective one needs both parties' confirmation (or a moderator) before it settles. */
export function deliverContract(c, { proof = null, confirmedBy = null } = {}) {
  if (c.state !== 'in_progress' && c.state !== 'delivered') return { ok: false, refused: REFUSED.STATE };
  if (proof) c.proof = proof;
  if (confirmedBy) c.confirmed.add(confirmedBy);
  if (c.state === 'in_progress') step(c, 'delivered');
  return { ok: true };
}
export const verified = (c) => (CONTRACT_TYPES[c.type]?.measurable ? c.proof != null : c.confirmed.has(c.issuer) && c.contractor != null && c.confirmed.has(c.contractor));
/**
 * SETTLE, once and atomically: success pays the contractor the reward less the recorded fee (a sink) and the maker's
 * share (a transfer to the maker named in the terms), and releases the collateral; a qualifying failure returns the
 * unused reward to the issuer and the collateral to the issuer under the failure policy; nothing is minted and nothing
 * paid past the locked funds; a retry settles nothing. A moderator's verdict stands in for verification (dispute).
 */
export function settleContract(c, gold, escrow, { success, byModerator = false }) {
  if (c.settledOnce) return { ok: false, refused: REFUSED.SETTLED };
  if (!['in_progress', 'delivered', 'disputed'].includes(c.state)) return { ok: false, refused: REFUSED.STATE };
  if (success && !byModerator && !verified(c)) return { ok: false, refused: REFUSED.UNVERIFIED };
  const contractor = c.contractor;
  if (!contractor) return { ok: false, refused: REFUSED.STATE };
  const legs = [];
  if (success) {
    const fee = Math.floor(c.reward * Number(c.terms.feeRate ?? 0));
    const maker = typeof c.terms.makerId === 'string' && c.terms.makerId !== contractor ? c.terms.makerId : null;
    const makerShare = maker ? Math.floor((c.reward - fee) * tune('contests.bundle.economy.MAKER_SHARE')) : 0;
    release(gold, contractor, c.reward);
    settleEscrow(escrow, c.rewardRef, contractor);
    legs.push({ leg: 'reward', to: contractor, amount: c.reward });
    if (fee > 0 && sink(gold, contractor, fee)) legs.push({ leg: 'fee', to: 'sink', amount: fee });
    if (makerShare > 0 && transfer(gold, contractor, maker, makerShare)) legs.push({ leg: 'maker', to: maker, amount: makerShare });
    if (c.collateral > 0) { release(gold, contractor, c.collateral); settleEscrow(escrow, c.collateralRef, contractor); legs.push({ leg: 'collateral', to: contractor, amount: c.collateral }); }
    step(c, 'settled');
  } else {
    release(gold, c.issuer, c.reward);
    refundEscrow(escrow, c.rewardRef);
    legs.push({ leg: 'reward', to: c.issuer, amount: c.reward });
    if (c.collateral > 0) { release(gold, c.issuer, c.collateral); settleEscrow(escrow, c.collateralRef, c.issuer); legs.push({ leg: 'collateral', to: c.issuer, amount: c.collateral }); }
    step(c, 'failed');
  }
  c.settledOnce = true;
  return { ok: true, legs };
}
/** CANCEL by the issuer before acceptance: the reward refunded once; cancelled -> refunded. */
export function cancelContract(c, gold, escrow, by) {
  if (by !== c.issuer || !['draft', 'funded', 'open'].includes(c.state)) return { ok: false, refused: REFUSED.STATE };
  if (c.rewardRef) { release(gold, c.issuer, c.reward); refundEscrow(escrow, c.rewardRef); }
  step(c, 'cancelled');
  step(c, 'refunded');
  c.settledOnce = true;
  return { ok: true };
}
/** EXPIRE an open contract past its deadline: the reward refunded once. */
export function expireContract(c, gold, escrow, nowMs) {
  if (c.state !== 'open' || nowMs < c.expiresAt) return false;
  release(gold, c.issuer, c.reward);
  refundEscrow(escrow, c.rewardRef);
  step(c, 'expired');
  c.settledOnce = true;
  return true;
}
/** DISPUTE a delivered subjective contract: a moderator settles it (GUILD-SEA-PLAN Q11's precedent). */
export function disputeContract(c, by) {
  if (!['in_progress', 'delivered'].includes(c.state) || (by !== c.issuer && by !== c.contractor)) return false;
  step(c, 'disputed');
  return true;
}
/** The contract page's row (the notice board's surface): never the proof, never the refs. */
export const contractRow = (c) => ({ id: c.id, type: c.type, issuer: c.issuer, contractor: c.contractor, reward: c.reward, collateral: c.collateral, state: c.state, expiresAt: c.expiresAt, hash: c.hash, version: c.version });
