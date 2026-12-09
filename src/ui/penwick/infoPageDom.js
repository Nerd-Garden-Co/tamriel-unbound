// @ts-check
// MB-L3e: THE ENHANCED INFO LINE - the page over infoHost.js's `hud` act [EnhancedInfo::ShowEnhancedEntityInfo]:
// what the Info click found, said as one HUD row. The row's dwell is the HOST's number (Utility::AddHUDText spends
// 0.8 + length x 0.03 seconds on it), not the page's - the page draws the words it is handed and nothing else.
import { el } from './penwickDom.js';

/** @param {{ text: string, subject?: string|null }} m */
export function infoLineNode(m) {
  const row = el('div', 'hud-text pw-info-line', m.text);
  row.setAttribute('role', 'status');
  if (m.subject) row.setAttribute('data-subject', m.subject);
  return row;
}
