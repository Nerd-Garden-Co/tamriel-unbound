// @ts-check
// What every bundle page is built from: the element maker, the act button CTRL-2's layer binds, and the journal's divider.
// A pulse asks accessibility.js's plan first, so the realm's ceiling and the player's reduction set its rate.
import { flashPlan, riskBadge, SURFACES } from '../../net/bundle/accessibility.js';
import { t } from '../../systems/textManager.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
export const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
/** The journal's divider (enhancedMenu.js pxDivider), so a page drawn under the pause face matches its siblings. */
export function divider(word) {
  const d = el('div', 'px-divider');
  d.append(el('span', 'px-gem'), el('span', 'px-divword', word), el('span', 'px-gem'));
  return d;
}
/** The rate a surface asks for is the audit's own row (accessibility.js SURFACES), so the table and the host never
 *  disagree about what a surface wishes to draw at; 0 for a surface the table does not name. */
export const surfaceHz = (id) => SURFACES.find((s) => s.id === id)?.flashHz ?? 0;
/** @typedef {{ bound?: Readonly<Record<string, string>>, reduce?: boolean, palette?: string }} PageDeps */
/** The key a bound act rides, as the host read it off CTRL-2's layer; null while the act has no row there. */
export const keyOf = (deps, act) => (act && deps?.bound?.[act]) || null;
export const KEY_WORD = () => t('bundle.key', 'Key:');
/**
 * An act button: `data-action` is the press the host routes, `data-act` the act's name in the controls layer (the
 * audit's four), its title the key when one is bound.
 * @param {string} cls @param {string} text @param {{ action: string, act?: string|null, key?: string|null }} o
 */
export function actButton(cls, text, { action, act = null, key = null }) {
  const b = el('button', `act ${cls}`.trim(), text);
  b.setAttribute('type', 'button');
  b.setAttribute('data-action', action);
  if (act) b.setAttribute('data-act', act);
  if (key) b.setAttribute('title', `${KEY_WORD()} ${key}`);
  return b;
}
/**
 * A pulsing node asks the plan: `data-hz` is the rate it may draw at (0 = still, and the class says so), never the
 * rate it asked for. The node's text or shape carries the meaning; the pulse only draws the eye.
 */
export function pulse(node, requestedHz, deps = {}) {
  const p = flashPlan(requestedHz, { reduce: !!deps?.reduce });
  node.setAttribute('data-hz', String(p.hz));
  if (p.still) node.className = node.className ? `${node.className} still` : 'still';
  return p;
}
/** A risk badge: the word and the shape first (classes a sheet can draw without colour), the palette's tier last. */
export function riskNode(tier, deps = {}) {
  const b = riskBadge(tier, deps?.palette ?? 'classic');
  const n = el('span', `risk-badge risk-${b.shape} risk-${b.palette}`, b.word);
  n.setAttribute('data-tier', String(b.tier));
  n.setAttribute('data-shape', b.shape);
  return n;
}
