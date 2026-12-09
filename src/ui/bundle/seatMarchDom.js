// @ts-check
// BUNDLE-H2 (the mount of BUNDLE-H's seatMarchTab.js): THE SEAT TAB'S MARCH BODY - the model's panels in its order,
// each a notice panel under its name: the parcels (the reader's own marked), the charter badge, the upkeep line, the
// defence tier, the structures (B4a's structure_health gap: the bar carries the tier name and the health as words,
// and a damaged bar pulses at the plan's rate, 6 Hz asked), the defender's windows. Panels with nothing stand down.
import { el, pulse, surfaceHz } from './bundleDom.js';

export const STRUCTURE_PULSE_HZ = () => surfaceHz('structure_health');

const panel = (name, cls) => { const p = el('section', `notice-panel ${cls}`); p.append(el('h3', null, name)); return p; };
export function structureNode(s, deps = {}) {
  const li = el('li', `march-structure${s.damaged ? ' damaged' : ''}`);
  li.setAttribute('data-structure', s.id);
  const share = s.healthMax > 0 ? Math.max(0, Math.min(1, s.health / s.healthMax)) : 0;
  const bar = el('span', `seat-bar march-health${share >= 1 ? ' past' : ''}`);
  const fill = el('i');
  fill.style.width = `${(share * 100).toFixed(1)}%`;
  bar.append(fill);
  pulse(bar, s.damaged ? STRUCTURE_PULSE_HZ() : 0, deps);
  li.append(bar, el('span', 'march-health-word', `${s.kind}: ${s.health}/${s.healthMax}`), el('p', 'notice-seat-mine', s.line));
  return li;
}
export function seatMarchBody(m, deps = {}) {
  const body = el('div', 'notice-cork notice-march');
  const parcels = panel(m.panels.parcels, 'march-parcels');
  const ol = el('ol', 'notice-standings');
  for (const r of m.parcels) { const li = el('li', `notice-standing${r.mine ? ' mine' : ''}`); li.setAttribute('data-parcel', r.id); li.append(el('span', null, r.line)); ol.append(li); }
  parcels.append(ol);
  body.append(parcels);
  if (m.charter) { const p = panel(m.panels.charter, 'march-charter'); p.append(el('p', 'notice-seat-mine', m.charter.line)); body.append(p); }
  if (m.upkeep) { const p = panel(m.panels.upkeep, `march-upkeep upkeep-${m.upkeep.state}`); p.append(el('p', 'notice-seat-mine', m.upkeep.line)); body.append(p); }
  if (m.adm) { const p = panel(m.panels.adm, `march-adm adm-${m.adm.tier}`); p.append(el('p', 'notice-seat-mine', m.adm.line)); body.append(p); }
  if (m.structures.length) { const p = panel(m.panels.structures, 'march-structures'); const ul = el('ul', 'march-structure-list'); for (const s of m.structures) ul.append(structureNode(s, deps)); p.append(ul); body.append(p); }
  if (m.windows.length) { const p = panel(m.panels.windows, 'march-windows'); const ul = el('ul', 'march-window-list'); for (const w of m.windows) ul.append(el('li', null, w.line)); p.append(ul); body.append(p); }
  return body;
}
