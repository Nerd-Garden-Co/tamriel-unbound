// @ts-check
// BUNDLE-H2 (the mount of BUNDLE-H's ritualBagPage.js): THE RITUAL BAG as a pause-face page beside Holdings - the
// journal's divider, a pair per batch (what it is, how much and whether it is in hand-off), the total line, the
// road's refusal while anything is carried. Nothing here is pressed; the bag is read.
import { el, divider } from './bundleDom.js';

export function ritualBagNode(model) {
  const page = el('div', 'px-ritualbag');
  page.append(divider(model.title));
  if (model.rows.length) {
    const dl = el('dl', 'stats');
    for (const r of model.rows) {
      const pair = el('div', 'pair');
      pair.append(el('dt', null, `${r.units} ${r.token}`), el('dd', null, r.expires ? `${r.word}, ${r.expires}` : r.word));
      dl.append(pair);
    }
    page.append(dl);
  }
  page.append(el('p', 'px-note', model.totalLine));
  if (model.refusal) page.append(el('p', 'hld-why', model.refusal));
  return page;
}
