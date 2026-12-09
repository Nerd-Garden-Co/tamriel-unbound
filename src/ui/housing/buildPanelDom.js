// @ts-check
// HOUSE-2: THE BUILD PANEL over buildMode.js's model - the rooms as tabs, the open room's hotspots with their pieces
// (Build / Buy on each the rank and the bag allow), the pieces standing with Take down. Presses: `housing:room:<id>`,
// `housing:pay:<materials|gold>`, `housing:build:<hotspot>:<piece>:<pay>`, `housing:unbuild:<piece>`.
import { el, actButton } from '../bundle/bundleDom.js';
import { housingAction as A } from '../../systems/housing/housingWindows.js';
import { BUILD_TEXT as B } from '../../systems/housing/buildMode.js';

export function buildPanelNode(m) {
  const cork = el('div', 'notice-cork housing-build');
  const head = el('section', 'notice-panel housing-head');
  head.append(el('h3', null, m.title));
  if (m.line) head.append(el('p', 'housing-build-rank', m.line));
  cork.append(head);
  if (!m.ok) { cork.append(el('p', 'notice-empty', m.refusal)); return cork; }
  const tabs = el('div', 'hld-acts housing-rooms');
  for (const r of m.rooms) tabs.append(actButton(r.on ? 'primary' : '', r.word, { action: A('room', r.id) }));
  cork.append(tabs);
  const pay = el('div', 'hld-acts housing-pay');
  for (const p of ['materials', 'gold']) pay.append(actButton(p === m.pay ? 'primary' : '', B.pay(p), { action: A('pay', p) }));
  cork.append(pay);
  for (const h of m.hotspots) {
    const sec = el('section', `notice-panel housing-hotspot family-${h.family}${h.taken ? ' taken' : ''}`);
    sec.setAttribute('data-hotspot', h.id);
    sec.append(el('h3', null, h.word));
    if (!h.taken) {
      const ul = el('ul', 'housing-pieces');
      for (const p of h.pieces) {
        const li = el('li', `housing-piece tier-${p.tier}${p.may ? '' : ' short'}`);
        li.setAttribute('data-piece', p.id);
        li.append(el('span', 'housing-piece-word', p.word), el('span', 'housing-piece-cost', p.cost));
        if (p.shortWord) li.append(el('span', 'housing-piece-short', p.shortWord));
        const b = actButton(p.may ? 'primary' : '', B.pay(m.pay), { action: A('build', h.id, p.id, m.pay) });
        if (!p.may) b.setAttribute('disabled', 'true');
        li.append(b);
        ul.append(li);
      }
      sec.append(ul);
    }
    cork.append(sec);
  }
  const standing = el('section', 'notice-panel housing-standing');
  standing.append(el('h3', null, B.standing()));
  if (!m.pieces.length) standing.append(el('p', 'notice-empty', B.nothing()));
  for (const p of m.pieces) {
    const row = el('div', 'housing-built');
    row.setAttribute('data-piece', p.id);
    row.append(el('span', 'housing-built-word', `${p.title} - ${p.word}`));
    if (p.may) row.append(actButton('', B.remove(), { action: A('unbuild', p.id) }));
    standing.append(row);
  }
  cork.append(standing);
  return cork;
}
