// @ts-check
// THE CALENDAR WINDOW'S MODEL - a ground's bookings laid over the days ahead with the free runs a booking
// could take (MARCH-1's gap and window bounds), the acts this reader may press on a booking (MARCH-1's opening,
// cancellation, clear-down and dispute laws), the kinds with their deposits, the ask the window sends. Pure; the
// service judges every act by MARCH-1's laws - this only says what the window draws and offers.
import { EVENTS_TUNABLES as T, DAY_S } from './eventsTunables.js';
import { MARCH_EVENT_TUNABLES as TE } from '../marches/marchesTunables.js';
import { EVENT_KINDS, EVENT_KIND_LIST, EVENT_STATE, EVENT_HOLDING, eventDepositOf, eventActorOk, eventWindowAt } from '../marches/eventLaw.js';
import { eventDisputeOk, eventClearState } from '../marches/eventClear.js';
import { MARCH_TEXT } from '../marches/marchesText.js';
import { EVENTS_TEXT, hhmm, dayWord } from './eventsText.js';

export const CALENDAR_ACTS = Object.freeze(['open', 'cancel', 'clear', 'dispute']);
/** The second a day starts (UTC, the service's clock). */
export const dayStartOf = (s) => Math.floor(s / DAY_S) * DAY_S;
const structuresLeft = (b) => (Array.isArray(b?.structures) ? b.structures.reduce((n, r) => n + (Array.isArray(r) ? Number(r[1]) || 0 : 0), 0) : 0);

/**
 * The acts this reader may press on a booking, in CALENDAR_ACTS order: open (booked, inside the window, before the
 * open-by grace runs out), cancel (booked), clear (under way or done, past the window, something standing or the
 * window not yet closed), dispute (within the day of a verdict). The booker's account or a guild hand at the rank.
 * @param {any} b @param {{ me: string|null, rank?: number|null, rankMax?: number, now: number }} o
 */
export function bookingActs(b, { me, rank = null, rankMax = 1, now }) {
  if (!b || typeof me !== 'string' || !eventActorOk(b, me, rank, rankMax)) return [];
  const acts = [];
  if (b.state === EVENT_STATE.booked && eventWindowAt(b, now) === 'inside' && now <= b.open_by) acts.push('open');
  if (b.state === EVENT_STATE.booked) acts.push('cancel');
  const left = structuresLeft(b);
  if ([EVENT_STATE.open, EVENT_STATE.done].includes(b.state) && eventClearState(b, now, left) !== 'open' && (left > 0 || b.state === EVENT_STATE.open)) acts.push('clear');
  if (eventDisputeOk(b, now)) acts.push('dispute');
  return acts;
}
/** A booking as the window's card draws it. @param {any} b @param {{ me: string|null, rank?: number|null, rankMax?: number, now: number }} o */
export function bookingCard(b, o) {
  const day = Math.floor(b.start_at / DAY_S);
  return {
    id: b.id, kind: b.kind, kindWord: MARCH_TEXT.eventKind(b.kind), state: b.state, stateWord: MARCH_TEXT.eventState(b.state),
    day, dayWord: dayWord(day), from: hhmm(b.start_at), to: hhmm(b.end_at), start_at: b.start_at, end_at: b.end_at, hours: (b.end_at - b.start_at) / 3600,
    deposit: b.deposit ?? 0, structures: structuresLeft(b), window: eventWindowAt(b, o.now), acts: bookingActs(b, o),
  };
}
/**
 * The days ahead: each with the bookings that hold the ground on it and the free runs a booking could take - the day
 * cut by every holding booking widened by the clear-down gap, nothing before the lead, runs shorter than the shortest
 * window dropped. `[start, end)` seconds.
 * @param {{ calendar?: any[], now: number, days?: number }} o
 */
export function calendarDays({ calendar = [], now, days = T['events.calendar.days'] }) {
  const gap = TE['marches.events.gap.s'], minS = TE['marches.events.window.minS'], lead = TE['marches.events.lead.minS'];
  const first = dayStartOf(now);
  const held = (calendar ?? []).filter((b) => b && EVENT_HOLDING.includes(b.state)).slice().sort((a, b) => a.start_at - b.start_at || a.end_at - b.end_at);
  const out = [];
  for (let d = 0; d < days; d++) {
    const dayStart = first + d * DAY_S, dayEnd = dayStart + DAY_S;
    const rows = held.filter((b) => b.start_at < dayEnd && b.end_at > dayStart).map((b) => ({ id: b.id ?? null, kind: b.kind, state: b.state, start_at: b.start_at, end_at: b.end_at }));
    const free = [];
    let cursor = Math.max(dayStart, now + lead);
    for (const b of rows) {
      const from = b.start_at - gap;
      if (from - cursor >= minS) free.push([cursor, from]);
      cursor = Math.max(cursor, b.end_at + gap);
    }
    if (dayEnd - cursor >= minS) free.push([cursor, dayEnd]);
    out.push({ day: Math.floor(dayStart / DAY_S), dayWord: dayWord(Math.floor(dayStart / DAY_S)), start_at: dayStart, bookings: rows, free });
  }
  return out;
}
/** The kinds the window offers: each with its word, tier, deposit and whether this realm lets it be booked (a guild war only while PvP is open). */
export const kindRows = (pvpOpen = false) => EVENT_KIND_LIST.map((kind) => ({ kind, word: MARCH_TEXT.eventKind(kind), tier: EVENT_KINDS[kind].tier, deposit: eventDepositOf(kind), pvp: EVENT_KINDS[kind].pvp, open: !EVENT_KINDS[kind].pvp || pvpOpen }));
/** The ask `/v1/marches/events/book` takes, as the window composes it off a free run's start. @param {any} o */
export function bookAskOf({ ground, kind, as = 'character', startAt, hours = T['events.calendar.slot.h'], structures = [] }) {
  return { ground, kind, as, start_at: startAt, hours, structures };
}
/**
 * THE WINDOW MODEL over one ground's read (`/v1/events/grounds` answers the ground, its calendar, my bookings and my
 * purse): the title, the ground line, the kinds, the days, my cards with their acts, the purse.
 * @param {any} o
 */
export function calendarModel({ ground = null, calendar = [], mine = [], now, me = null, rank = null, rankMax = 1, pvpOpen = false, enabled = true, purse = 0, days } = {}) {
  if (!enabled) return { enabled: false, ground: null, title: EVENTS_TEXT.withheld(), groundLine: '', kinds: [], days: [], mine: [], purse: 0, empty: EVENTS_TEXT.withheld() };
  if (!ground) return { enabled: true, ground: null, title: EVENTS_TEXT.noGround(), groundLine: '', kinds: [], days: [], mine: [], purse: 0, empty: EVENTS_TEXT.noGround() };
  const o = { me, rank, rankMax, now };
  const cards = (mine ?? []).filter((b) => b && b.ground === ground.id).slice().sort((a, b) => b.start_at - a.start_at).map((b) => bookingCard(b, o));
  return {
    enabled: true, ground: { id: ground.id, name: ground.name ?? '', size: ground.size ?? '', capacity: ground.capacity ?? 0, n: ground.n ?? 0 },
    title: EVENTS_TEXT.title(ground.name ?? '', ground.n ?? 0), groundLine: EVENTS_TEXT.groundLine(EVENTS_TEXT.size(ground.size), ground.capacity ?? 0),
    kinds: kindRows(pvpOpen), days: calendarDays({ calendar, now, days }), mine: cards, purse: Number(purse) || 0, empty: cards.length ? '' : EVENTS_TEXT.none(),
  };
}
