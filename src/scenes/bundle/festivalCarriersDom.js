// @ts-check
// BUNDLE-H2 (the mounts of BUNDLE-H's festivalCarriers.js): what the festival's carriers show when read - the VERSE
// PLAQUE (the lines in the verse's order, the clue), the LANTERN LIST (each temple's lantern and its state, a lit one
// pulsing at the plan's rate; the press to light a dark one is the act the controls layer binds), the MERCHANT's
// choice box after the blessing. The lantern flats and the merchant stand in the street; these are their readings.
import { el, actButton, keyOf, pulse, surfaceHz } from '../../ui/bundle/bundleDom.js';
import { t } from '../../systems/textManager.js';

export const LANTERN_ACT_KEY = 'bundle.lantern.light';
export const LANTERN_PULSE_HZ = () => surfaceHz('lantern_road');
export const FESTIVAL_DOM_WORDS = Object.freeze({
  verse: () => t('bundle.festival.verse', 'The verse'),
  lanterns: () => t('bundle.festival.lanterns', 'The lanterns'),
  light: () => t('bundle.festival.light', 'Light it'),
  lantern: (c) => `${c.temple}: ${c.state}`,
});

export function versePlaqueNode(v) {
  const sec = el('section', 'notice-panel festival-verse');
  sec.append(el('h3', null, FESTIVAL_DOM_WORDS.verse()));
  for (const line of v.lines) sec.append(el('p', 'festival-verse-line', line));
  return sec;
}
export function lanternListNode(carriers, deps = {}) {
  const sec = el('section', 'notice-panel festival-lanterns');
  sec.append(el('h3', null, FESTIVAL_DOM_WORDS.lanterns()));
  const ul = el('ul', 'festival-lantern-list');
  for (const c of carriers) {
    const li = el('li', `festival-lantern lantern-${c.state}`);
    li.setAttribute('data-divine', c.divine);
    const flame = el('span', 'lantern-flame');
    pulse(flame, c.state === 'lit' ? LANTERN_PULSE_HZ() : 0, deps);
    li.append(flame, el('span', 'lantern-word', FESTIVAL_DOM_WORDS.lantern(c)));
    if (c.state === 'dark') li.append(actButton('primary', FESTIVAL_DOM_WORDS.light(), { action: `bundle:lantern-light:${c.divine}`, act: LANTERN_ACT_KEY, key: keyOf(deps, LANTERN_ACT_KEY) }));
    ul.append(li);
  }
  sec.append(ul);
  return sec;
}
export function merchantChoiceNode(m) {
  const sec = el('section', `notice-panel festival-merchant${m.open ? ' open' : ''}`);
  sec.setAttribute('data-divine', m.divine);
  sec.append(el('p', 'notice-seat-mine', m.line));
  if (m.choices.length) {
    const acts = el('div', 'hld-acts');
    m.choices.forEach((c, i) => acts.append(actButton(i === 0 ? 'primary' : '', c, { action: `bundle:merchant-choose:${i}` })));
    sec.append(acts);
  }
  return sec;
}
