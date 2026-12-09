// @ts-check
// BUNDLE-H2 (the mount of BUNDLE-H's officerPanel.js): THE OFFICER PANEL on the guild page - the reader's role, a row
// per pending request with Approve (the act the controls layer binds) and Carry out where the model allows, the
// successor, the audit tail; off while governance is off.
import { el, actButton, keyOf } from './bundleDom.js';
import { OFFICER_WORDS } from './officerPanel.js';
import { t } from '../../systems/textManager.js';

export const OFFICER_ACT_KEY = 'bundle.officer.approve';
export const OFFICER_PANEL_WORDS = Object.freeze({
  role: (role) => `${t('bundle.officer.role', 'Your role:')} ${role}`,
  off: () => t('bundle.officer.off', 'This guild keeps no officers\' book.'),
  audit: () => t('bundle.officer.audit', 'Lately'),
  auditLine: (a) => `${a.actor}: ${a.act}`,
});

export function officerRowNode(row, deps = {}) {
  const li = el('li', `officer-row officer-${row.state}`);
  li.setAttribute('data-request', row.id);
  li.append(el('span', null, row.line));
  if (row.mayApprove || row.mayExecute) {
    const acts = el('div', 'hld-acts');
    if (row.mayApprove) acts.append(actButton('primary', OFFICER_WORDS.approve, { action: `bundle:officer-approve:${row.id}`, act: OFFICER_ACT_KEY, key: keyOf(deps, OFFICER_ACT_KEY) }));
    if (row.mayExecute) acts.append(actButton('', OFFICER_WORDS.execute, { action: `bundle:officer-execute:${row.id}` }));
    li.append(acts);
  }
  return li;
}
export function officerPanelNode(panel, deps = {}) {
  const sec = el('section', 'notice-panel officer-panel');
  sec.append(el('h3', null, panel.title));
  if (!panel.on) { sec.append(el('p', 'notice-empty', OFFICER_PANEL_WORDS.off())); return sec; }
  sec.append(el('p', 'notice-seat-mine', OFFICER_PANEL_WORDS.role(panel.role)));
  if (panel.empty) sec.append(el('p', 'notice-empty', panel.empty));
  else { const ol = el('ol', 'officer-rows'); for (const r of panel.rows) ol.append(officerRowNode(r, deps)); sec.append(ol); }
  sec.append(el('p', 'notice-seat-mine', panel.successorLine));
  if (panel.audit.length) {
    sec.append(el('h3', null, OFFICER_PANEL_WORDS.audit()));
    const ul = el('ul', 'officer-audit');
    for (const a of panel.audit) ul.append(el('li', null, OFFICER_PANEL_WORDS.auditLine(a)));
    sec.append(ul);
  }
  return sec;
}
