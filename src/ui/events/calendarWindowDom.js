// @ts-check
// BAY-EVENTS: THE CALENDAR WINDOW as a board tab's cork over calendarLaw.js's model - the ground's head, the kinds to
// book (a button each, the deposit as its title), the days with their bookings and a button on each free run, my
// bookings as cards with the acts the law allows; every press is a `data-action` the host routes
// (`events:<act>:<id>`, `events:kind:<ground>:<kind>`, `events:slot:<ground>:<start>`). `open` is the act the
// controls layer may bind (`events.open`), its key shown when bound (BUNDLE-H2's shape).
import { el, actButton, keyOf } from '../bundle/bundleDom.js';
import { EVENTS_TEXT, hhmm } from '../../systems/events/eventsText.js';

export const OPEN_ACT_KEY = 'events.open';

/** One day's row: the bookings that hold it, a Book button on each free run (none: the taken word). */
export function calendarDayNode(day, groundId) {
  const sec = el('section', 'notice-panel events-day');
  sec.setAttribute('data-day', String(day.day));
  sec.append(el('h3', null, day.dayWord));
  if (day.bookings.length) {
    const ul = el('ul', 'events-bookings');
    for (const b of day.bookings) {
      const li = el('li', `events-booking state-${b.state}`, EVENTS_TEXT.booked(b.kind, hhmm(b.start_at), hhmm(b.end_at), b.state));
      if (b.id) li.setAttribute('data-booking', b.id);
      ul.append(li);
    }
    sec.append(ul);
  }
  if (day.free.length) {
    const acts = el('div', 'hld-acts events-free');
    for (const [from] of day.free) acts.append(actButton('', EVENTS_TEXT.bookAt(hhmm(from)), { action: `events:slot:${groundId}:${from}` }));
    sec.append(acts);
  } else sec.append(el('p', 'events-taken', EVENTS_TEXT.taken()));
  return sec;
}
/** My booking's card: its words, the acts the law allows as buttons. */
export function bookingCardNode(card, deps = {}) {
  const sec = el('section', `notice-panel events-card state-${card.state}`);
  sec.setAttribute('data-booking', card.id);
  sec.append(el('h3', null, EVENTS_TEXT.card(card.kindWord, card.dayWord, card.from, card.to)));
  sec.append(el('p', 'events-line', EVENTS_TEXT.cardLine(card.stateWord, card.deposit, card.structures)));
  if (card.acts.length) {
    const acts = el('div', 'hld-acts');
    for (const a of card.acts) {
      const open = a === 'open';
      acts.append(actButton(open ? 'primary' : '', EVENTS_TEXT.act(a), { action: `events:${a}:${card.id}`, act: open ? OPEN_ACT_KEY : null, key: open ? keyOf(deps, OPEN_ACT_KEY) : null }));
    }
    sec.append(acts);
  }
  return sec;
}
/** The window: the head, the kinds, the days, my cards, the purse. */
export function calendarWindowNode(model, deps = {}) {
  const cork = el('div', 'notice-cork events-calendar');
  const head = el('section', 'notice-panel events-head');
  head.append(el('h3', null, model.title));
  if (model.groundLine) head.append(el('p', 'events-ground-line', model.groundLine));
  cork.append(head);
  if (!model.enabled || !model.ground) { cork.append(el('p', 'notice-empty', model.empty)); return cork; }
  const kinds = el('section', 'notice-panel events-kinds');
  kinds.append(el('h3', null, EVENTS_TEXT.book()));
  const row = el('div', 'hld-acts');
  for (const k of model.kinds) {
    const b = actButton('', k.word, { action: `events:kind:${model.ground.id}:${k.kind}` });
    b.setAttribute('title', EVENTS_TEXT.deposit(k.deposit));
    if (!k.open) b.setAttribute('disabled', 'true');
    row.append(b);
  }
  kinds.append(row);
  cork.append(kinds);
  for (const d of model.days) cork.append(calendarDayNode(d, model.ground.id));
  const mine = el('section', 'notice-panel events-mine');
  mine.append(el('h3', null, EVENTS_TEXT.mine()));
  if (model.empty) mine.append(el('p', 'notice-empty', model.empty));
  for (const c of model.mine) mine.append(bookingCardNode(c, deps));
  if (model.purse > 0) {
    const purse = el('div', 'hld-acts events-purse');
    purse.append(el('span', 'notice-seat-mine', EVENTS_TEXT.purse(model.purse)), actButton('', EVENTS_TEXT.act('collect'), { action: 'events:collect' }));
    mine.append(purse);
  }
  cork.append(mine);
  return cork;
}
