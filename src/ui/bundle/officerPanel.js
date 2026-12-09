// @ts-check
// The guild officer panel: pending requests with their approvals and the acts this officer may take on each.
// A model over governance.js's guild record, so the panel reads what the service holds.
import { roleOf, requestState, quorumOf, may, governanceOn } from '../../net/bundle/governance.js';

export const OFFICER_WORDS = Object.freeze({
  title: 'Officers', none: 'Nothing waits on an officer.', approve: 'Approve', execute: 'Carry out',
  state: Object.freeze({ pending: 'awaiting approval', approved: 'approved, waiting', ready: 'ready', expired: 'expired', none: '' }),
  successor: (s) => (s ? `Successor: ${s}` : 'No successor named'),
});
export const AUDIT_TAIL = 8;

/** A request's row: approvals over the quorum, the state, what `me` may press. */
export function requestRow(g, id, me, nowMs) {
  const r = g.pending.get(id);
  if (!r) return null;
  const state = requestState(g, id, nowMs);
  const quorum = quorumOf(g, r.act);
  const carries = may(g, me, r.act);
  return {
    id, act: r.act, proposer: r.proposer, approvals: r.approvers.size, quorum, state, word: OFFICER_WORDS.state[state],
    mayApprove: carries && state !== 'expired' && !r.approvers.has(me),
    mayExecute: carries && state === 'ready',
    expiresAt: r.expiresAt, landsAt: r.landsAt,
    line: `${r.act} by ${r.proposer}: ${r.approvers.size}/${quorum}, ${OFFICER_WORDS.state[state]}`,
  };
}
/** The panel: the role, the requests (oldest first), the successor, the audit tail (newest first). */
export function officerPanelModel(g, me, nowMs) {
  const rows = [...g.pending.keys()].map((id) => requestRow(g, id, me, nowMs)).filter(Boolean).sort((a, b) => a.expiresAt - b.expiresAt);
  return {
    title: OFFICER_WORDS.title, on: governanceOn(), role: roleOf(g, me) ?? 'citizen', rows,
    empty: rows.length ? null : OFFICER_WORDS.none,
    successorLine: OFFICER_WORDS.successor(g.successor),
    audit: [...g.audit].slice(-AUDIT_TAIL).reverse().map((a) => ({ actor: a.actor, act: a.act, at: a.at })),
  };
}
