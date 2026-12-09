// @ts-check
// HOUSE-2: THE HOUSING WINDOWS as corks over their pure models (systems/housing/housingWindows.js, houseWindow.js) -
// the town stead's board (plots to claim, mine with their acts, the purse), the placing ghost's card (the kinds, the
// rules each green or red, Place / Nudge / Demolish) and the house window with its pages (the sign, the coffer, the
// expansion, who may enter, the leases). Every press is a `data-action` the host routes: `housing:<act>:<arg...>`.
import { el, actButton } from '../bundle/bundleDom.js';
import { HOUSING_WINDOW_TEXT as W, housingAction as A } from '../../systems/housing/housingWindows.js';
import { HOUSE_PAGE_TEXT as P } from '../../systems/housing/houseWindow.js';

/** The town stead's board. */
export function plotWindowNode(m) {
  const cork = el('div', 'notice-cork housing-stead');
  const head = el('section', 'notice-panel housing-head');
  head.append(el('h3', null, m.title));
  if (m.caps) head.append(el('p', 'housing-caps', m.caps));
  cork.append(head);
  if (m.empty && !m.free.length && !m.mine.length) { cork.append(el('p', 'notice-empty', m.empty)); return cork; }
  const free = el('section', 'notice-panel housing-free');
  free.append(el('h3', null, W.steadFree()));
  const ul = el('ul', 'housing-plots');
  for (const p of m.free) {
    const li = el('li', `housing-plot size-${p.size}`);
    li.setAttribute('data-plot', p.id);
    li.append(el('span', 'housing-plot-row', p.row), el('span', 'housing-plot-line', p.line), actButton('', W.act('claim'), { action: A('claim', p.id) }));
    ul.append(li);
  }
  free.append(ul);
  cork.append(free);
  const mine = el('section', 'notice-panel housing-mine');
  mine.append(el('h3', null, W.steadMine()));
  if (m.empty) mine.append(el('p', 'notice-empty', m.empty));
  for (const p of m.mine) {
    const sec = el('section', `housing-plot-card state-${p.state}`);
    sec.setAttribute('data-plot', p.id);
    sec.append(el('h3', null, p.row), el('p', 'housing-plot-line', p.line));
    const acts = el('div', 'hld-acts');
    for (const a of p.acts) acts.append(actButton(a === 'pay' ? 'primary' : '', W.act(a), { action: A(a, p.id) }));
    sec.append(acts);
    mine.append(sec);
  }
  if (m.purse > 0) {
    const purse = el('div', 'hld-acts housing-purse');
    purse.append(el('span', 'notice-seat-mine', W.purse(m.purse)), actButton('', W.act('collect'), { action: A('collect') }));
    mine.append(purse);
  }
  cork.append(mine);
  return cork;
}

/** The placing card over the ghost. */
export function placeWindowNode(m) {
  const cork = el('div', 'notice-cork housing-place');
  const head = el('section', 'notice-panel housing-head');
  head.append(el('h3', null, m.title));
  if (m.line) head.append(el('p', 'housing-place-line', m.line));
  cork.append(head);
  if (!m.enabled) { cork.append(el('p', 'notice-empty', m.refusal)); return cork; }
  if (m.kinds.length) {
    const kinds = el('section', 'notice-panel housing-kinds');
    kinds.append(el('h3', null, W.placeKinds()));
    const row = el('div', 'hld-acts');
    for (const k of m.kinds) {
      const b = actButton(k.kind === m.kind ? 'primary' : '', k.word, { action: A('kind', k.kind) });
      b.setAttribute('title', W.placeDeed(k.price));
      row.append(b);
    }
    kinds.append(row);
    const classes = el('div', 'hld-acts housing-classes');
    for (const c of m.classes) classes.append(actButton(c.on ? 'primary' : '', c.word, { action: A('class', c.cls) }));
    kinds.append(classes);
    cork.append(kinds);
  }
  if (m.rules.length) {
    const rules = el('section', 'notice-panel housing-rules');
    rules.append(el('h3', null, W.placeRules()));
    const ul = el('ul', 'housing-rule-list');
    for (const r of m.rules) {
      const li = el('li', `housing-rule ${r.ok ? 'ok' : 'bad'}`, r.word);
      li.setAttribute('data-rule', r.rule);
      ul.append(li);
    }
    rules.append(ul, el('p', m.ok ? 'housing-verdict ok' : 'housing-verdict bad', m.refusal));
    cork.append(rules);
  }
  const acts = el('div', 'hld-acts housing-place-acts');
  for (const a of m.acts) acts.append(actButton(a === 'place' || a === 'nudge' ? 'primary' : '', W.act(a), { action: m.id ? A(a, m.id) : A(a) }));
  cork.append(acts);
  return cork;
}

function listNode(l) {
  const sec = el('section', `housing-list list-${l.kind}`);
  sec.append(el('h3', null, `${l.word} (${l.entries.length}/${l.max})`));
  const ul = el('ul', 'housing-entries');
  if (!l.entries.length) ul.append(el('li', 'housing-entry empty', P.listEmpty()));
  for (const e of l.entries) {
    const li = el('li', 'housing-entry', e);
    if (l.may) li.append(actButton('', W.act('remove'), { action: A('unlist', l.kind, l.key, e) }));
    ul.append(li);
  }
  sec.append(ul);
  if (l.may && l.entries.length < l.max) sec.append(actButton('', W.act('add'), { action: A('list', l.kind, l.key) }));
  return sec;
}

/** The house window: its pages as tabs, the one open drawn. */
export function houseWindowNode(m) {
  const cork = el('div', 'notice-cork housing-house');
  const head = el('section', 'notice-panel housing-head');
  head.append(el('h3', null, m.title || m.empty));
  if (m.key) head.append(el('p', 'housing-role', m.roleWord));
  cork.append(head);
  if (!m.key) { cork.append(el('p', 'notice-empty', m.empty)); return cork; }
  const tabs = el('div', 'hld-acts housing-pages');
  for (const p of m.pages) tabs.append(actButton(p.on ? 'primary' : '', p.word, { action: A('page', m.key, p.page) }));
  cork.append(tabs);
  const body = el('section', `notice-panel housing-page page-${m.page}`);
  if (m.page === 'sign') {
    const dl = el('dl', 'housing-sign');
    for (const [k, v] of m.sign) dl.append(el('dt', `sign-${k}`, k), el('dd', null, v));
    body.append(dl);
    if (m.acts.includes('transfer') && m.sign.some(([k]) => k === 'stage')) body.append(actButton('', W.act('touch'), { action: A('touch', m.key) }));
  } else if (m.page === 'coffer') {
    if (!m.coffer) body.append(el('p', 'notice-empty', P.cofferNone()));
    else {
      body.append(el('p', `housing-coffer-line comfort-${m.coffer.comfort}`, m.coffer.line));
      const acts = el('div', 'hld-acts');
      if (m.coffer.may) for (const o of m.coffer.options) acts.append(actButton('', o.word, { action: A('coffer', m.key, o.days) }));
      if (m.coffer.salvage) acts.append(actButton('primary', W.act('salvage'), { action: A('salvage', m.key) }));
      if (m.coffer.demolish) acts.append(actButton('', W.act('demolish'), { action: A('demolish', m.key) }));
      body.append(acts);
    }
  } else if (m.page === 'expand') {
    body.append(el('p', 'housing-expand-line', m.expand.line), el('p', 'housing-expand-next', m.expand.next));
    if (m.expand.may) body.append(actButton('primary', W.act('expand'), { action: A('expand', m.key) }));
  } else if (m.page === 'access') {
    body.append(el('p', 'housing-level-line', m.access.line));
    if (m.access.may.level) {
      const row = el('div', 'hld-acts housing-levels');
      for (const l of m.access.levels) row.append(actButton(l.on ? 'primary' : '', l.word, { action: A('level', m.key, l.level) }));
      body.append(row);
    }
    for (const l of m.access.lists) body.append(listNode({ ...l, key: m.key }));
    if (m.access.may.log) {
      const log = el('section', 'housing-log');
      log.append(el('h3', null, P.logTitle()));
      const ul = el('ul', 'housing-log-rows');
      for (const r of m.access.log) { const li = el('li', `log-${r.act}`, r.word); li.setAttribute('data-at', String(r.at)); ul.append(li); }
      log.append(ul);
      body.append(log);
    }
  } else if (m.page === 'lease') {
    if (m.lease.empty) body.append(el('p', 'notice-empty', m.lease.empty));
    for (const o of m.lease.offers) {
      const li = el('div', 'housing-offer', o.word);
      if (o.take) li.append(actButton('primary', W.act('take'), { action: A('lease-take', o.house, o.room) }));
      body.append(li);
    }
    for (const l of m.lease.leases) {
      const sec = el('section', `housing-lease state-${l.state}`);
      sec.setAttribute('data-lease', l.id);
      sec.append(el('p', null, l.word));
      const acts = el('div', 'hld-acts');
      for (const a of l.acts) acts.append(actButton(a === 'renew' ? 'primary' : '', W.act(a), { action: A(`lease-${a}`, l.id) }));
      sec.append(acts);
      body.append(sec);
    }
    if (m.lease.may) body.append(actButton('', W.act('offer'), { action: A('lease-offer', m.key) }));
  }
  cork.append(body);
  return cork;
}
