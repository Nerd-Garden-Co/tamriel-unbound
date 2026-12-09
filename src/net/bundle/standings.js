// @ts-check
// Six ledgers, never one number: a crime per jurisdiction, military rank, guild rank, patron favour, reputation and the arena's rating.
// An escrow-backed bounty promises nothing that is not locked, so a warrant and a hunt mark never stand as a bare number.
import { tune } from './bundleTunables.js';

export const LEDGERS = Object.freeze(['crime_jurisdiction', 'military_rank', 'guild_rank', 'patron_favour', 'reputation', 'rating']);
/** @typedef {{ rows: Map<string, { value: number, version: number }> }} Standings */
/** @returns {Standings} */
export const newStandings = () => ({ rows: new Map() });
const rowKey = (ledger, key) => `${ledger}|${key}`;
/** A ledger's value under a key (a region, a guild, a patron, a season); never read from another ledger. */
export function standingOf(s, ledger, key) {
  if (!LEDGERS.includes(ledger)) throw new Error(`ledger ${ledger}`);
  return s.rows.get(rowKey(ledger, key))?.value ?? 0;
}
/** A change with its version bump; a non-finite delta changes nothing. */
export function adjustStanding(s, ledger, key, delta) {
  if (!LEDGERS.includes(ledger)) throw new Error(`ledger ${ledger}`);
  if (!Number.isFinite(delta) || delta === 0) return s.rows.get(rowKey(ledger, key)) ?? { value: 0, version: 0 };
  const k = rowKey(ledger, key);
  const row = s.rows.get(k) ?? { value: 0, version: 0 };
  const next = { value: row.value + delta, version: row.version + 1 };
  s.rows.set(k, next);
  return next;
}
/** The six ledgers of one account for the standing page, in LEDGERS' order. */
export const standingsPage = (s) => LEDGERS.map((ledger) => ({ ledger, rows: [...s.rows].filter(([k]) => k.startsWith(`${ledger}|`)).map(([k, r]) => ({ key: k.slice(ledger.length + 1), value: r.value, version: r.version })) }));

// ── the escrow book ──
/** @typedef {{ next: number, locks: Map<string, { owner: string, amount: number, state: 'locked'|'settled'|'refunded' }> }} EscrowBook */
/** @returns {EscrowBook} */
export const newEscrowBook = () => ({ next: 1, locks: new Map() });
/** Gold locked out of an owner's purse; the purse is the caller's (a negative or zero amount locks nothing). */
export function lockEscrow(book, owner, amount) {
  if (!(amount > 0) || !Number.isSafeInteger(amount)) return null;
  const ref = `esc-${book.next++}`;
  book.locks.set(ref, { owner, amount, state: 'locked' });
  return ref;
}
/** A lock paid out once to `to`; a settled or refunded lock pays nothing again. */
export function settleEscrow(book, ref, to) {
  const l = book.locks.get(ref);
  if (!l || l.state !== 'locked') return null;
  l.state = 'settled';
  return { to, amount: l.amount };
}
/** A lock given back once to its owner. */
export function refundEscrow(book, ref) {
  const l = book.locks.get(ref);
  if (!l || l.state !== 'locked') return null;
  l.state = 'refunded';
  return { to: l.owner, amount: l.amount };
}
/** Conservation: gold locked = gold still held + gold paid out + gold refunded. */
export const escrowTotals = (book) => [...book.locks.values()].reduce((t, l) => ({ ...t, [l.state]: t[l.state] + l.amount, locked_total: t.locked_total + l.amount }), { locked: 0, settled: 0, refunded: 0, locked_total: 0 });

// ── warrants against hunt marks ──
export const WARRANT_KINDS = Object.freeze(['warrant', 'hunt_mark']);
export const ISSUERS = Object.freeze(['system', 'player']);
/** @typedef {{ id: string, kind: 'warrant'|'hunt_mark', target: string, targetKind: 'player'|'npc', issuer: 'system'|'player', issuedBy: string|null, escrowRef: string|null, jurisdiction: string, expiresAt: number, state: 'open'|'cleared'|'expired'|'void' }} Warrant */
/** @typedef {{ next: number, rows: Map<string, Warrant> }} WarrantBoard */
/** @returns {WarrantBoard} */
export const newWarrantBoard = () => ({ next: 1, rows: new Map() });

/**
 * A warrant is a PLAYER target under a jurisdiction; a hunt mark is an NPC target (the bounty board's beasts, the
 * hunters' quarry). A player-issued warrant stands only with escrow behind it; the system's needs none. A warrant on
 * oneself, a wrong target kind for the kind, or an expiry in the past is refused.
 * @param {WarrantBoard} b @param {Omit<Warrant, 'id'|'state'>} w @param {number} now
 */
export function postWarrant(b, w, now) {
  if (!WARRANT_KINDS.includes(w.kind) || !ISSUERS.includes(w.issuer)) return null;
  if (w.kind === 'warrant' && w.targetKind !== 'player') return null;
  if (w.kind === 'hunt_mark' && w.targetKind !== 'npc') return null;
  if (w.issuer === 'player' && (!w.escrowRef || !w.issuedBy || w.issuedBy === w.target)) return null;
  if (!(w.expiresAt > now)) return null;
  const id = `${w.kind}-${b.next++}`;
  const row = /** @type {Warrant} */ ({ ...w, id, state: 'open' });
  b.rows.set(id, row);
  return row;
}
/** The open rows against a target, by kind. */
export const openAgainst = (b, target, kind = null) => [...b.rows.values()].filter((r) => r.state === 'open' && r.target === target && (!kind || r.kind === kind));
/** A warrant or mark cleared once by its hunter: the escrow settles to the hunter. */
export function clearWarrant(b, escrow, id, hunter) {
  const r = b.rows.get(id);
  if (!r || r.state !== 'open' || hunter === r.target) return null;
  r.state = 'cleared';
  return { row: r, paid: r.escrowRef ? settleEscrow(escrow, r.escrowRef, hunter) : null };
}
/** The clock lapses what is past its expiry; a player's escrow goes back. */
export function expireWarrants(b, escrow, now) {
  const out = [];
  for (const r of b.rows.values()) {
    if (r.state !== 'open' || r.expiresAt > now) continue;
    r.state = 'expired';
    out.push({ row: r, refunded: r.escrowRef ? refundEscrow(escrow, r.escrowRef) : null });
  }
  return out;
}

// ── escrow-backed bounties over the bounty board ──
/** A posting stands only with the purse locked: the poster locks `gold`, the posting carries the ref; a bounty with no
 *  lock is no bounty. */
export function postBountyEscrowed(escrow, poster, gold, bountyId) {
  const escrowRef = lockEscrow(escrow, poster, gold);
  if (!escrowRef) return null;
  return { bountyId, poster, gold, escrowRef };
}

// ── REQ-RULE-01 (BUNDLE-Q1-REPOINT.md B1-4 pin): one campaign enrollment per ACCOUNT, whichever character asks ──
/** @typedef {{ rows: Map<string, { campaignId: string, account: string, side: string, joinedAt: number }> }} Enrollments */
/** @returns {Enrollments} */
export const newEnrollments = () => ({ rows: new Map() });
export function enroll(e, campaignId, account, side, now) {
  const k = `${campaignId}|${account}`;
  if (e.rows.has(k)) return null;
  const row = { campaignId, account, side, joinedAt: now };
  e.rows.set(k, row);
  return row;
}
export const enrollmentOf = (e, campaignId, account) => e.rows.get(`${campaignId}|${account}`) ?? null;
/** The patron cooldown (Q2/Q14): a patron changed within PATRON_COOLDOWN_DAYS is refused. */
export const patronChangeOk = (lastChangedAtMs, nowMs) => !Number.isFinite(lastChangedAtMs) || nowMs - lastChangedAtMs >= tune('contests.bundle.hostility.PATRON_COOLDOWN_DAYS') * 86_400_000;
