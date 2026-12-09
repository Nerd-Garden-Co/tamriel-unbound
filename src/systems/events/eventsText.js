// @ts-check
// the calendar window's words, every key literal for the extractor; the kinds, states and refusals are
// MARCH-1's (marchesText.js MARCH_TEXT) and are read from there.
import { t } from '../textManager.js';

const pad2 = (n) => String(n).padStart(2, '0');
/** `HH:MM` of a second of the day (UTC, as the service's clock is). */
export const hhmm = (s) => { const d = ((s % 86_400) + 86_400) % 86_400; return `${pad2(Math.floor(d / 3600))}:${pad2(Math.floor((d % 3600) / 60))}`; };
/** `YYYY-MM-DD` of a day number (UTC). */
export const dayWord = (day) => new Date(day * 86_400_000).toISOString().slice(0, 10);

export const EVENTS_TEXT = Object.freeze({
  title: (name, n) => t('events.calendar.title', '{name}: event ground {n}', { name, n }),
  groundLine: (size, capacity) => t('events.calendar.groundLine', 'A {size} ground for {capacity}.', { size, capacity }),
  size: (s) => ({ town: t('events.ground.size.town', 'town'), city: t('events.ground.size.city', 'city') })[s] ?? s,
  withheld: () => t('events.calendar.withheld', 'The grounds are closed on this realm.'),
  noGround: () => t('events.calendar.noGround', 'No event ground stands here.'),
  book: () => t('events.calendar.book', 'Book'),
  bookAt: (at) => t('events.calendar.bookAt', 'Book {at}', { at }),
  deposit: (gold) => t('events.calendar.deposit', 'Deposit {gold} gold', { gold }),
  booked: (kind, from, to, state) => t('events.calendar.booked', '{kind} {from}-{to} ({state})', { kind, from, to, state }),
  free: () => t('events.calendar.free', 'Free all day'),
  taken: () => t('events.calendar.taken', 'Booked all day'),
  mine: () => t('events.calendar.mine', 'My bookings'),
  none: () => t('events.calendar.none', 'You hold no booking.'),
  card: (kind, day, from, to) => t('events.calendar.card', '{kind} on {day}, {from}-{to}', { kind, day, from, to }),
  cardLine: (state, deposit, structures) => t('events.calendar.cardLine', '{state}; deposit {deposit}; {structures} structures', { state, deposit, structures }),
  purse: (gold) => t('events.calendar.purse', '{gold} gold owed to you', { gold }),
  act: (a) => ({ open: t('events.act.open', 'Open'), cancel: t('events.act.cancel', 'Cancel'), clear: t('events.act.clear', 'Clear'), dispute: t('events.act.dispute', 'Dispute'), collect: t('events.act.collect', 'Collect') })[a] ?? a,
});
