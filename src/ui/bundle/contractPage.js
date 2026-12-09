// @ts-check
// The contract page: each contract as the row hands it, with only the acts this reader may press by its state.
// A page over server rows; every act is a server call the host wires.
import { contractRow, CONTRACT_TYPES, STATES } from '../../net/bundle/contracts.js';
import { riskPreview } from '../../net/bundle/logistics.js';

export const CONTRACT_ACTS = Object.freeze(['accept', 'deliver', 'settle', 'dispute', 'cancel']);
export const CONTRACT_WORDS = Object.freeze({
  title: 'Contracts', empty: 'No contracts are posted.', accept: 'Accept', deliver: 'Deliver', settle: 'Settle', dispute: 'Dispute', cancel: 'Withdraw',
  risk: (p) => `${p.leagues} leagues, ${p.exposedLeagues} exposed; risk ${p.risk} of 3; ${p.valueAtRisk} gold at risk; fee ${p.fee}`,
  collateral: (n) => (n > 0 ? `${n} gold of collateral locked at acceptance` : 'no collateral'),
  expires: (ms) => (ms <= 0 ? 'expired' : ms < 3_600_000 ? `${Math.ceil(ms / 60_000)} min left` : `${Math.floor(ms / 3_600_000)} h left`),
});

/** The acts `me` may press on a contract: by its state and who I am to it (the server re-checks every one). */
export function contractActs(c, me, nowMs) {
  const out = [];
  const live = nowMs < c.expiresAt;
  if (c.state === 'open' && live && me !== c.issuer) out.push('accept');
  if ((c.state === 'accepted' || c.state === 'in_progress') && me === c.contractor) out.push('deliver');
  if (c.state === 'delivered' && me === c.issuer) out.push('settle');
  if (c.state === 'delivered' && (me === c.issuer || me === c.contractor)) out.push('dispute');
  if ((c.state === 'funded' || c.state === 'open') && me === c.issuer) out.push('cancel');
  return out;
}
/** A card: the row, the acts, the words, the preview when the host hands the route's legs (the valuation the host disclosed, else the reward). */
export function contractCard(c, me, nowMs, legs = null, valuation = null) {
  const row = contractRow(c);
  const preview = legs ? riskPreview({ legs, fee: Math.floor(c.reward * (c.terms?.feeRate ?? 0)), valueSnapshot: valuation ?? c.reward }) : null;
  return {
    ...row, measurable: CONTRACT_TYPES[c.type]?.measurable ?? null, acts: contractActs(c, me, nowMs),
    mine: me === c.issuer, taken: me === c.contractor,
    collateralLine: CONTRACT_WORDS.collateral(c.collateral), expiresLine: CONTRACT_WORDS.expires(c.expiresAt - nowMs),
    preview, previewLine: preview ? CONTRACT_WORDS.risk(preview) : null,
  };
}
/** The page: the live contracts first (open before the rest), the settled and exited after, newest expiry first.
 *  @param {{ legsOf?: (c: any) => (readonly { tier: string, leagues: number }[]|null), valuationOf?: (c: any) => (number|null) }} [hooks] */
export function contractPageModel(contracts, me, nowMs, hooks = {}) {
  const legsOf = hooks.legsOf ?? (() => null), valuationOf = hooks.valuationOf ?? (() => null);
  const rank = (c) => (STATES.includes(c.state) ? (c.state === 'open' ? 0 : c.state === 'settled' ? 2 : 1) : 3);
  const cards = [...contracts].sort((a, b) => rank(a) - rank(b) || b.expiresAt - a.expiresAt).map((c) => contractCard(c, me, nowMs, legsOf(c), valuationOf(c)));
  return { title: CONTRACT_WORDS.title, cards, empty: cards.length ? null : CONTRACT_WORDS.empty, open: cards.filter((c) => c.state === 'open').length };
}
