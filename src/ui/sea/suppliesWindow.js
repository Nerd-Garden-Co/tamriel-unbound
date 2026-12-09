// @ts-check
// SEA-H2: THE SUPPLIES COUNTER - the buyer's SELL list as an overlay in the naval windows' kit (no new CSS: .dfnaval-*),
// stood by the world's `openSell(place, list)` door (scenes/sea/seaBuyerHost.js); a press sells through the host's
// `sell(good, units)` and the counter repaints over the list the host answers. Pure words in ui/sea/suppliesModel.js.
import { suppliesText, suppliesPress, SUPPLIES_TEXT } from './suppliesModel.js';
import { injectEnhancedStyle, injectEnhancedFonts } from '../enhanced/enhancedStyle.js';
import { injectNavalKit } from '../naval/navalHud.js';
import { injectNavalWindowStyle } from '../naval/navalPlunderWindow.js';
import { closeOnOutsideTap, registerOverlay } from '../enhanced/enhancedOverlays.js';
import { overlayAction } from '../input.js';

const el = (tag, cls = null, text = null) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const button = (text, cls, onPress) => { const b = /** @type {HTMLButtonElement} */ (el('button', cls, text)); b.setAttribute('type', 'button'); b.onclick = (e) => { e.stopPropagation(); if (!b.disabled) onPress(); }; return b; };
const able = (b, can) => { b.disabled = !can; b.classList.toggle('disabled', !can); return b; };

/**
 * deps = { place, buyer?, list: () => rows (the host's live list), sell(good, units) -> Promise<{ ok?, error? }>, say?(text) }
 * Answers the host's overlay shape (isChoiceWindow, done, dispose, ...), as the naval windows do.
 */
export function createSuppliesOverlay(deps) {
  if (typeof document === 'undefined') return null;
  injectEnhancedStyle(); injectEnhancedFonts(); injectNavalWindowStyle(); injectNavalKit(document);
  let fired = false;
  const host = el('div');
  host.id = 'sea-supplies';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  const shell = el('div', 'dfnaval-shell');
  shell.setAttribute('role', 'dialog');
  const win = el('div', 'dfnaval-win');
  const head = el('header', 'dfnaval-winhead');
  const titleBox = el('div', 'dfnaval-wintitle');
  const h2 = el('h2'); const sub = el('p', 'dfnaval-winsub'); const note = el('p', 'dfnaval-note');
  titleBox.append(h2, sub, note);
  const leave = button(SUPPLIES_TEXT.leave(), 'dfnaval-btn dfnaval-close', () => close());
  head.append(titleBox, leave);
  const body = el('div', 'dfnaval-winbody');
  const list = el('ul', 'dfnaval-holdlist');
  body.append(el('p', 'dfnaval-lede'), list);
  win.append(head, body); shell.append(win); host.append(shell);
  let unregister = () => {};
  const close = () => { if (fired) return; unregister(); globalThis.removeEventListener('keydown', onKey, { capture: true }); offOutside(); host.remove(); fired = true; };
  unregister = registerOverlay(close);
  const render = () => {
    if (fired) return;
    const m = suppliesText({ place: deps.place, buyer: deps.buyer ?? null, list: deps.list?.() ?? [] });
    h2.textContent = m.title; sub.textContent = deps.place?.name ?? ''; shell.setAttribute('aria-label', m.title);
    body.firstChild.textContent = m.lede;
    for (const n of [...list.children]) n.remove();
    for (const r of m.rows) {
      const li = el('li', 'dfnaval-item dfnaval-officerow');
      const text = el('div'); text.append(el('b', null, r.title), el('span', null, r.words));
      const presses = el('div', 'dfnaval-presses');
      const press = (units) => { const p = suppliesPress(deps.list?.() ?? [], r.good, units); if (!p) return; deps.sell(p.good, p.units).then((res) => { note.textContent = res && 'error' in res ? String(res.error) : ''; render(); }); };
      presses.append(able(button(SUPPLIES_TEXT.sellOne(), 'dfnaval-btn dfnaval-tradebuy', () => press(1)), r.canOne), able(button(r.sellAll, 'dfnaval-btn dfnaval-tradebuy', () => press(Infinity)), r.canAll));
      li.append(text, presses); list.append(li);
    }
    if (!m.rows.length) list.append(el('li', 'dfnaval-item more', m.none));
  };
  const onKey = (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); close(); } };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = closeOnOutsideTap(shell, '.dfnaval-win', () => close());
  render();
  leave.focus?.({ preventScroll: true });
  return { isChoiceWindow: true, get done() { return fired; }, input() {}, click() {}, wheel() {}, hover() {}, tick() {}, draw() {}, dispose() { close(); }, repaint: () => render() };
}
