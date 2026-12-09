// @ts-check
// BUNDLE-B3-6 (design bundle spec 04 sections 3, 4.2, 7; 05 section 8): GOVERNANCE AND EVACUATION - the eight roles
// as labels over the shipped guild powers (guilds/powers.rs; one approver today), MULTI-OFFICER APPROVAL for the
// four high-risk acts (treasury withdrawal, demolition, land transfer, declaration) with a quorum and an expiry, a
// delay before a high-risk change lands, the AUDIT log (actor, act, before, after), REVOCATION, a SUCCESSOR and an
// emergency recovery by a Moderator, membership SNAPSHOTS by effective date so nobody switches to dodge a siege or
// farm a reward, LOCAL LAW published at the boundary under caps, and the Right of Evacuation's PropertyRecovery
// record settled once. Pure; the guild routes and the vault are the hosts.
import { tune } from './bundleTunables.js';

export const governanceOn = () => tune('contests.bundle.economy.GOVERNANCE_ON') > 0;
const H_MS = 3_600_000;

/** The eight roles (3) and what each may do; a Citizen is granted access and nothing else. */
export const ROLES = Object.freeze({
  charter_holder: Object.freeze(['transfer', 'constitution', 'set_role', 'treasury', 'demolish', 'declare', 'treaty', 'stock', 'build', 'defend']),
  castellan: Object.freeze(['defend', 'build']), treasurer: Object.freeze(['treasury']), quartermaster: Object.freeze(['stock']),
  foreman: Object.freeze(['build', 'demolish']), diplomat: Object.freeze(['treaty']), marshal: Object.freeze(['declare', 'defend']), citizen: Object.freeze([]),
});
/** The four acts that may need more than one officer (3), with the default quorum when the guild sets none. */
export const HIGH_RISK = Object.freeze({ treasury: 2, demolish: 2, transfer: 3, declare: 2 });
export const roleMay = (role, act) => (ROLES[role] ?? []).includes(act);

/** @typedef {{ roles: Map<string, string>, approvalsNeeded: Map<string, number>, successor: string|null, audit: { actor: string, act: string, at: number, before: unknown, after: unknown }[], pending: Map<string, { act: string, proposer: string, approvers: Set<string>, openedAt: number, expiresAt: number, landsAt: number, payload: unknown }>, snapshots: { member: string, guild: string|null, effectiveAt: number }[], version: number }} Guild */
/** @returns {Guild} */
export const newGuild = (holder) => ({ roles: new Map([[holder, 'charter_holder']]), approvalsNeeded: new Map(Object.entries(HIGH_RISK)), successor: null, audit: [], pending: new Map(), snapshots: [], version: 0 });
const log = (g, actor, act, before, after, at) => { g.audit.push({ actor, act, at, before, after }); g.version += 1; };
export const roleOf = (g, member) => g.roles.get(member) ?? null;
/** SET ROLE by the holder; every change audited; a role revoked at once (a stale officer's later command fails the role check). */
export function setRole(g, by, member, role, nowMs) {
  if (roleOf(g, by) !== 'charter_holder' || (role !== null && !(role in ROLES)) || member === by) return false;
  const before = roleOf(g, member);
  if (role === null) g.roles.delete(member); else g.roles.set(member, role);
  log(g, by, 'set_role', { member, role: before }, { member, role }, nowMs);
  return true;
}
/** The quorum for an act: the guild's configured count, 1 where the act is not high-risk. */
export const quorumOf = (g, act) => g.approvalsNeeded.get(act) ?? 1;
/** The holder configures a quorum (1..5) per high-risk act. */
export function setQuorum(g, by, act, n, nowMs) {
  if (roleOf(g, by) !== 'charter_holder' || !(act in HIGH_RISK) || !Number.isSafeInteger(n) || n < 1 || n > 5) return false;
  log(g, by, 'set_quorum', { act, n: quorumOf(g, act) }, { act, n }, nowMs);
  g.approvalsNeeded.set(act, n);
  return true;
}
/** A command's role check (every command, server-side): the actor's role must carry the act. */
export const may = (g, actor, act) => roleMay(roleOf(g, actor) ?? 'citizen', act);
/**
 * PROPOSE a high-risk act: the proposer counts as the first approver; the request expires after APPROVALS_EXPIRE_H and,
 * once approved, lands only after HIGH_RISK_DELAY_H (the delay a compromised officer cannot skip).
 */
export function propose(g, by, act, payload, nowMs, requestId) {
  if (!may(g, by, act) || g.pending.has(requestId)) return null;
  const r = { act, proposer: by, approvers: new Set([by]), openedAt: nowMs, expiresAt: nowMs + tune('contests.bundle.economy.APPROVALS_EXPIRE_H') * H_MS, landsAt: nowMs + tune('contests.bundle.economy.HIGH_RISK_DELAY_H') * H_MS, payload };
  g.pending.set(requestId, r);
  log(g, by, `propose:${act}`, null, payload, nowMs);
  return r;
}
/** APPROVE by another officer who carries the act; a second approval by the same officer counts once; past expiry nothing. */
export function approve(g, by, requestId, nowMs) {
  const r = g.pending.get(requestId);
  if (!r || nowMs >= r.expiresAt || !may(g, by, r.act)) return false;
  if (r.approvers.has(by)) return false;
  r.approvers.add(by);
  log(g, by, `approve:${r.act}`, null, { requestId }, nowMs);
  return true;
}
/** The state of a request: pending / approved (quorum met, delay running) / ready / expired. */
export function requestState(g, requestId, nowMs) {
  const r = g.pending.get(requestId);
  if (!r) return 'none';
  if (nowMs >= r.expiresAt) return 'expired';
  if (r.approvers.size < quorumOf(g, r.act)) return 'pending';
  return nowMs >= r.landsAt ? 'ready' : 'approved';
}
/** EXECUTE a ready request once; the act is audited with its payload; anything else lands nothing. */
export function execute(g, by, requestId, nowMs) {
  if (requestState(g, requestId, nowMs) !== 'ready') return null;
  const r = g.pending.get(requestId);
  g.pending.delete(requestId);
  log(g, by, r.act, null, r.payload, nowMs);
  return r.payload;
}
/** The SUCCESSOR the holder names; succession hands the charter to the successor once the holder is gone (or at the holder's word). */
export function nameSuccessor(g, by, member, nowMs) {
  if (roleOf(g, by) !== 'charter_holder' || !g.roles.has(member) || member === by) return false;
  log(g, by, 'successor', g.successor, member, nowMs);
  g.successor = member;
  return true;
}
export function succeed(g, { holderGone, byHolder = false }, nowMs) {
  const holder = [...g.roles].find(([, r]) => r === 'charter_holder')?.[0] ?? null;
  if (!g.successor || !(holderGone || byHolder)) return false;
  if (holder) g.roles.set(holder, 'citizen');
  g.roles.set(g.successor, 'charter_holder');
  log(g, g.successor, 'succeeded', holder, g.successor, nowMs);
  g.successor = null;
  return true;
}
/** EMERGENCY RECOVERY by a Moderator (never gameplay): the charter handed to a named member, audited under the staff actor. */
export function emergencyRecovery(g, { staff, moderator }, member, nowMs) {
  if (!moderator || !g.roles.has(member)) return false;
  const holder = [...g.roles].find(([, r]) => r === 'charter_holder')?.[0] ?? null;
  if (holder) g.roles.set(holder, 'citizen');
  g.roles.set(member, 'charter_holder');
  log(g, `staff:${staff}`, 'emergency_recovery', holder, member, nowMs);
  return true;
}
/** MEMBERSHIP SNAPSHOTS (3): a change of guild takes effect MEMBERSHIP_SNAPSHOT_H later, so the roster at a siege or a reward is the one that stood before the switch. */
export function joinGuild(g, member, guild, nowMs) {
  g.snapshots.push({ member, guild, effectiveAt: nowMs + tune('contests.bundle.economy.MEMBERSHIP_SNAPSHOT_H') * H_MS });
  g.version += 1;
}
export const guildOfAt = (g, member, atMs) => [...g.snapshots].filter((s) => s.member === member && s.effectiveAt <= atMs).sort((a, b) => b.effectiveAt - a.effectiveAt)[0]?.guild ?? null;

// ── local law published at the boundary (3; 05 section 8) ──
export const LOCAL_LAW_FIELDS = Object.freeze(['visitorAccess', 'rent', 'tax', 'hunting', 'emergency']);
/** The caps a local law must respect: tax under the seat edicts' cap (TITHE_CAP's number is seatEdicts'; here the bundle's 0.1), rent whole, quest passage toll-free. */
export const LOCAL_LAW_CAPS = Object.freeze({ tax: 0.1, rent: 10_000 });
/** @param {Record<string, unknown>} law */
export function publishLocalLaw(g, by, law, nowMs) {
  if (!may(g, by, 'constitution')) return { ok: false, refused: 'role' };
  const out = {};
  for (const k of LOCAL_LAW_FIELDS) out[k] = law[k] ?? null;
  if (typeof out.tax === 'number' && out.tax > LOCAL_LAW_CAPS.tax) return { ok: false, refused: 'tax_cap' };
  if (typeof out.rent === 'number' && (out.rent > LOCAL_LAW_CAPS.rent || !Number.isSafeInteger(out.rent))) return { ok: false, refused: 'rent' };
  out.questPassageTollFree = true;
  log(g, by, 'local_law', null, out, nowMs);
  return { ok: true, law: out };
}

// ── the Right of Evacuation (04 section 4.2; 05 section 8) ──
export const RECOVERY_STATES = Object.freeze(['reserved', 'delivered', 'expired']);
/** @typedef {{ id: string, account: string, parcelId: string, itemIds: readonly string[], destination: string, fee: number, deadlineAt: number, availableAt: number, state: string, receipt: string|null }} PropertyRecovery */
/**
 * RESERVE the items for recovery: unique ids reserved once (no original and recovery copy), a bounded fee by the
 * disclosed valuation, a delay before pickup and a deadline after; outlaw storage is disclosed as excluded before the deposit.
 * @returns {PropertyRecovery|null}
 */
export function reserveRecovery({ id, account, parcelId, itemIds, destination, valuation, nowMs, outlawStorage = false }) {
  if (outlawStorage || !Array.isArray(itemIds) || itemIds.length === 0 || new Set(itemIds).size !== itemIds.length) return null;
  const fee = Math.floor(Math.max(0, valuation) * tune('contests.bundle.economy.EVAC_FEE_RATE'));
  return { id, account, parcelId, itemIds: Object.freeze([...itemIds]), destination, fee, availableAt: nowMs + tune('contests.bundle.economy.EVAC_DELAY_H') * H_MS, deadlineAt: nowMs + tune('contests.bundle.economy.EVAC_DEADLINE_H') * H_MS, state: 'reserved', receipt: null };
}
/** DELIVER once, after the delay and before the deadline, to the lawful storage named; the receipt is the proof. */
export function deliverRecovery(r, nowMs, receipt) {
  if (r.state !== 'reserved' || nowMs < r.availableAt || nowMs >= r.deadlineAt) return false;
  r.state = 'delivered';
  r.receipt = receipt;
  return true;
}
export function expireRecovery(r, nowMs) {
  if (r.state !== 'reserved' || nowMs < r.deadlineAt) return false;
  r.state = 'expired';
  return true;
}
