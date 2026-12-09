// @ts-check
// MARCH-1: THE TEMPORARY STRUCTURES, THE CLEAR-DOWN AND THE STATEMENTS - a booking
// places structures from the existing prop art alone (ASSET RULE: these are words the host maps onto art already in
// the tree), capped; the ground is cleared after the event - by the booker inside the grace, else by the service with
// the deposit forfeited; a cancellation refunds by its notice; every statement sums to the deposit, nothing minted;
// a dispute within the day opens a mod_cases row.
import { MARCH_EVENT_TUNABLES as T } from './marchesTunables.js';
import { EVENT_STATE } from './eventLaw.js';

/** The structure words a booking may place; each names the existing art the host draws it with (never new art). */
export const STRUCTURE_KINDS = Object.freeze(['tent', 'stall', 'banner', 'fence', 'bonfire', 'podium', 'ring_rope', 'signpost']);
export const structureKindOk = (k) => typeof k === 'string' && STRUCTURE_KINDS.includes(k);
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** The structures judged: known kinds, whole counts, under the per-kind and the total caps. Answers the kept list `[[kind, n]]` or `{ error }`. */
export function eventStructuresOk(list) {
  if (!Array.isArray(list)) return { error: 'event-structures' };
  const counts = new Map();
  for (const row of list) {
    if (!Array.isArray(row) || !structureKindOk(row[0]) || !int(row[1]) || row[1] < 1) return { error: 'event-structures' };
    counts.set(row[0], (counts.get(row[0]) ?? 0) + row[1]);
  }
  let total = 0;
  for (const [, n] of counts) { if (n > T['marches.events.structures.perKindMax']) return { error: 'event-structures-many' }; total += n; }
  if (total > T['marches.events.structures.max']) return { error: 'event-structures-many' };
  return { ok: true, structures: STRUCTURE_KINDS.filter((k) => counts.has(k)).map((k) => [k, counts.get(k)]), total };
}
/** The clear-down on `now` for an event whose window ended: clear (nothing stands), clearing (inside the grace), overdue (past it). */
export function eventClearState(booking, now, structuresLeft = 0) {
  if (!booking || now < booking.end_at) return 'open';
  if (!(structuresLeft > 0)) return 'clear';
  return now - booking.end_at <= T['marches.events.clear.graceS'] ? 'clearing' : 'overdue';
}
/** A CLEAR judged once the window ended: the structures down inside the grace keep the deposit; standing past it (the service's sweep clears them) forfeit it. */
/** @param {any} [o] */
export function eventClearOk({ booking, now, structuresLeft = 0 } = {}) {
  if (!booking || ![EVENT_STATE.open, EVENT_STATE.done].includes(booking.state)) return { error: 'event-state' };
  const c = eventClearState(booking, now, structuresLeft);
  if (c === 'open') return { error: 'event-window' };
  return c === 'overdue' ? { ok: true, state: EVENT_STATE.forfeited, cleared_at: now, forfeit: true } : { ok: true, state: EVENT_STATE.done, cleared_at: now, forfeit: false };
}
/** The refund of a cancellation: whole a day or more ahead, the late share nearer, nothing once the window opened. */
export function eventCancelRefund(booking, now) {
  const ahead = booking.start_at - now;
  if (ahead >= T['marches.events.cancel.fullRefundS']) return booking.deposit;
  if (ahead > 0) return Math.floor((booking.deposit * T['marches.events.cancel.lateRefundPct']) / 100);
  return 0;
}
/**
 * THE STATEMENTS of a verdict, each `{ to_kind, to_id, amount, kind }`: done returns the deposit whole; a no-show
 * forfeits its share to the burn; forfeited (structures standing past the grace) burns the clear share; cancelled
 * refunds by the notice. Sums to the deposit exactly.
 */
export function eventVerdictPays(booking, verdict, { now = booking?.start_at ?? 0 } = {}) {
  const rows = [];
  const line = (to_kind, to_id, amount, kind) => { if (amount > 0) rows.push({ to_kind, to_id, amount, kind }); };
  const k = booking.booker_kind, who = booking.booker_id, d = booking.deposit ?? 0;
  const burn = (pct) => Math.floor((d * pct) / 100);
  switch (verdict) {
    case 'done': line(k, who, d, 'deposit_return'); return rows;
    case 'no_show': { const f = burn(T['marches.events.noShow.forfeitPct']); line('burn', null, f, 'deposit_forfeit'); line(k, who, d - f, 'deposit_return'); return rows; }
    case 'forfeit': { const f = burn(T['marches.events.clear.forfeitPct']); line('burn', null, f, 'deposit_forfeit'); line(k, who, d - f, 'deposit_return'); return rows; }
    case 'cancel': { const r = eventCancelRefund(booking, now); line(k, who, r, 'refund'); line('burn', null, d - r, 'deposit_forfeit'); return rows; }
    default: line(k, who, d, 'refund'); return rows;
  }
}
/** A dispute stands within the day of a no-show or a forfeit verdict; unsettled past the second day the verdict stands. */
export const eventDisputeOk = (booking, now) => !!booking && [EVENT_STATE.no_show, EVENT_STATE.forfeited, EVENT_STATE.done].includes(booking.state) && Number.isFinite(booking.closed_at) && now - booking.closed_at <= T['marches.events.dispute.s'];
export const eventDisputeStands = (disputedAt, now) => Number.isFinite(disputedAt) && now - disputedAt <= T['marches.events.disputeSettle.s'];
