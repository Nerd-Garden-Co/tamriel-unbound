// @ts-check
// MARCH-1: THE EVENT-GROUND LAW - a large open ground booked on a calendar by a player
// or a guild through the server for a player-driven event: the kinds and their tiers, the state machine, a booking
// judged (the lead, the window, the calendar with its clear-down gap, the caps, the deposit), the opening of the
// event on the ground inside its window, the verdicts. Guild wars book only while the realm opens `pvp`.
// Pure; the service keeps the calendar and moves the gold by these answers.
import { MARCH_EVENT_TUNABLES as T } from './marchesTunables.js';
import { WRIT_ID_RE, WRIT_RID_RE } from '../../net/writLaw.js';
import { SEA_HOLDER_RE } from '../../net/sea/seaContractLaw.js';
import { GUILD_ID_RE } from './plotLaw.js';
import { PVP_HELD_WORD } from '../../net/pvpHold.js';

/** The kinds: each its deposit tier and whether it is a PvP act. */
export const EVENT_KINDS = Object.freeze({
  festival: Object.freeze({ tier: 2, pvp: false }),
  market: Object.freeze({ tier: 1, pvp: false }),
  fair: Object.freeze({ tier: 2, pvp: false }),
  tournament: Object.freeze({ tier: 3, pvp: false }),
  race_start: Object.freeze({ tier: 2, pvp: false }),
  race_finish: Object.freeze({ tier: 2, pvp: false }),
  muster: Object.freeze({ tier: 1, pvp: false }),
  guild_war: Object.freeze({ tier: 3, pvp: true }),
});
export const EVENT_KIND_LIST = Object.freeze(Object.keys(EVENT_KINDS));
export const EVENT_BOOKER = Object.freeze(['character', 'guild']);
export const EVENT_STATE = Object.freeze({ booked: 'booked', open: 'open', done: 'done', cancelled: 'cancelled', no_show: 'no_show', forfeited: 'forfeited', disputed: 'disputed' });
/** The states that still hold the ground on the calendar. */
export const EVENT_HOLDING = Object.freeze([EVENT_STATE.booked, EVENT_STATE.open]);
export const EVENT_ACTS = Object.freeze({
  open: Object.freeze({ from: [EVENT_STATE.booked], to: EVENT_STATE.open }),
  done: Object.freeze({ from: [EVENT_STATE.open], to: EVENT_STATE.done }),
  cancel: Object.freeze({ from: [EVENT_STATE.booked], to: EVENT_STATE.cancelled }),
  no_show: Object.freeze({ from: [EVENT_STATE.booked], to: EVENT_STATE.no_show }),
  forfeit: Object.freeze({ from: [EVENT_STATE.open], to: EVENT_STATE.forfeited }),
  dispute: Object.freeze({ from: [EVENT_STATE.done, EVENT_STATE.no_show, EVENT_STATE.forfeited], to: EVENT_STATE.disputed }),
  settle: Object.freeze({ from: [EVENT_STATE.disputed], to: EVENT_STATE.done }),
});
export const EVENT_PAY_KINDS = Object.freeze(['deposit_return', 'deposit_forfeit', 'tax', 'refund']);
export const EVENT_ID_RE = WRIT_ID_RE;
export const EVENT_RID_RE = WRIT_RID_RE;
export const eventIdOk = (id) => typeof id === 'string' && EVENT_ID_RE.test(id);
export const eventRidOk = (rid) => typeof rid === 'string' && EVENT_RID_RE.test(rid);
export const eventKindOk = (k) => typeof k === 'string' && Object.hasOwn(EVENT_KINDS, k);
export const eventBookerOk = (kind, id) => (kind === 'character' ? typeof id === 'string' && SEA_HOLDER_RE.test(id) : kind === 'guild' ? typeof id === 'string' && GUILD_ID_RE.test(id) : false);
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** The next state for `act` from `state`, or null for an act the state does not take. */
export function eventTransition(state, act) {
  const a = EVENT_ACTS[act];
  return a && a.from.includes(state) ? a.to : null;
}
/** The deposit a kind posts: the base by the tier. */
export const eventDepositOf = (kind) => (eventKindOk(kind) ? T['marches.events.deposit.base'] * EVENT_KINDS[kind].tier : 0);

/** Whether `[start, end)` touches a booking that still holds the ground, with the clear-down gap on either side. */
export function eventOverlaps(calendar, startAt, endAt, gap = T['marches.events.gap.s']) {
  return (calendar ?? []).some((b) => b && EVENT_HOLDING.includes(b.state) && startAt < b.end_at + gap && b.start_at < endAt + gap);
}

/**
 * A BOOKING judged: a registered, unheld booker of the shape; a known kind (a guild war only while `pvpOpen`); a guild
 * books through an officer or the master; the window inside the lead and the length bounds; the ground free of it on
 * the calendar with the gap; the booker's open bookings under the cap. Answers the row's shape or `{ error }`.
 */
/** @param {any} [o] */
export function eventBookOk({ ground, kind, bookerKind, bookerId, by = null, rank = null, rankMax = 1, startAt, hours, now, calendar = [], open = 0, pvpOpen = false, held = false, guest = false } = {}) {
  if (guest) return { error: 'event-account' };
  if (held) return { error: 'event-held' };
  if (!eventIdOk(ground)) return { error: 'event-ground' };
  if (!eventKindOk(kind)) return { error: 'event-kind' };
  if (EVENT_KINDS[kind].pvp && !pvpOpen) return { error: PVP_HELD_WORD };
  if (!EVENT_BOOKER.includes(bookerKind) || !eventBookerOk(bookerKind, bookerId)) return { error: 'event-booker' };
  if (bookerKind === 'guild' && !(Number.isSafeInteger(rank) && rank <= rankMax)) return { error: 'event-rank' };
  if (!int(now) || !int(startAt)) return { error: 'event-clock' };
  const lead = startAt - now;
  if (lead < T['marches.events.lead.minS'] || lead > T['marches.events.lead.maxS']) return { error: 'event-lead' };
  if (!Number.isFinite(hours) || hours <= 0) return { error: 'event-window' };
  const len = Math.round(hours * 3600);
  if (len < T['marches.events.window.minS'] || len > T['marches.events.window.maxS']) return { error: 'event-window' };
  const endAt = startAt + len;
  if (eventOverlaps(calendar, startAt, endAt)) return { error: 'event-taken' };
  if (open >= (bookerKind === 'guild' ? T['marches.events.perGuild.open'] : T['marches.events.perBooker.open'])) return { error: 'event-full' };
  return { ok: true, ground, kind, booker_kind: bookerKind, booker_id: bookerId, booked_by: by ?? bookerId, deposit: eventDepositOf(kind), start_at: startAt, end_at: endAt, open_by: startAt + T['marches.events.open.graceS'], state: EVENT_STATE.booked, booked_at: now };
}

/** The booking's window on `now`: before, open (inside), or past. */
export const eventWindowAt = (booking, now) => (now < booking.start_at ? 'before' : now < booking.end_at ? 'inside' : 'past');
/** An OPEN judged: the booker (or their guild's officer) stands the event up inside its window before the open-by grace runs out. */
/** @param {any} [o] */
export function eventOpenOk({ booking, by, now, rank = null, rankMax = 1 } = {}) {
  if (!booking || booking.state !== EVENT_STATE.booked) return { error: 'event-state' };
  if (!eventActorOk(booking, by, rank, rankMax)) return { error: 'event-booker' };
  if (eventWindowAt(booking, now) !== 'inside') return { error: 'event-window' };
  if (now > booking.open_by) return { error: 'event-late' };
  return { ok: true, state: EVENT_STATE.open, opened_at: now };
}
/** Whether `by` acts for the booking: its character (any of the account's), or a guild member at the rank. */
export function eventActorOk(booking, by, rank, rankMax) {
  if (!booking || typeof by !== 'string' || !by) return false;
  if (booking.booker_kind === 'character') return booking.booker_id.slice(0, booking.booker_id.indexOf(':')) === by.slice(0, by.indexOf(':'));
  return Number.isSafeInteger(rank) && rank <= rankMax;
}
/** The verdict the service's sweep reaches on `now`: a booked event never opened past its open-by is a no-show; an open event past its window is done (the clear-down's verdict is eventClear's). */
export function eventVerdictOf(booking, now) {
  if (!booking) return null;
  if (booking.state === EVENT_STATE.booked && now > booking.open_by) return 'no_show';
  if (booking.state === EVENT_STATE.open && now >= booking.end_at) return 'done';
  return null;
}
