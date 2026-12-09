// @ts-check
// The reasons one player can report another for, as buttons over the game: Report on a name in the chat's player list
// opens it, a press picks one, Cancel or Escape puts it away. Made like the code of conduct's card (ui/conductCard.js): on
// the overlay stack, its presses its own, the pointer let go while it stands.
import { HUB_REPORT_KINDS } from '../net/hubReportLaw.js';
import { REPORT_KIND_TEXT } from '../net/chatCommands.js';
import { registerOverlay } from './enhanced/enhancedOverlays.js';
import { overlayAction } from './input.js';
import { t } from '../systems/textManager.js';

export const REPORT_PICKER_STYLE_ID = 'dagger-report-picker-style';
export const REPORT_PICKER_CSS = `
.dfreport { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 30; display: none;
  flex-direction: column; gap: 6px; width: min(320px, calc(100vw - 32px)); box-sizing: border-box; padding: 12px 14px;
  background: rgba(16, 18, 22, .97); border: 1px solid #6b5a3a; border-radius: 6px; color: #e9e4d9; font-family: inherit;
  box-shadow: 0 8px 28px rgba(0, 0, 0, .55); }
.dfreport[data-up="1"] { display: flex; }
.dfreport-title { font-size: 15px; font-weight: 600; color: #e8c46a; margin: 0 0 4px; }
.dfreport-btn { min-height: 32px; padding: 4px 12px; border-radius: 3px; border: 1px solid #6b5a3a; background: #2b323b;
  color: #e9e4d9; font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
.dfreport-btn.cancel { background: none; text-align: right; }
.dfreport-btn:hover { background: #e8c46a; color: #0e1013; }
.dfreport.touch .dfreport-btn { min-height: 44px; }
`;

/**
 * @param {object} [o]
 * @param {boolean} [o.touch]
 * @param {Document} [o.doc]
 * @param {any} [o.win]  the window its Escape is read on (capture)
 * @param {(close: () => void) => () => void} [o.register]  the overlay stack's door (enhancedOverlays.js registerOverlay)
 */
export function createReportPicker({ touch = false, doc = document, win = globalThis, register = registerOverlay } = {}) {
  if (doc?.getElementById && !doc.getElementById(REPORT_PICKER_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = REPORT_PICKER_STYLE_ID;
    st.textContent = REPORT_PICKER_CSS;
    (doc.head ?? doc.body)?.append(st);
  }
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div', `dfreport${touch ? ' touch' : ''}`);
  root.dataset.up = '0';
  root.setAttribute('role', 'dialog');
  doc.body?.append(root);
  const swallow = (e) => e.stopPropagation();   // a press on the picker is the picker's - never a swing
  for (const k of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) root.addEventListener(k, swallow);
  let up = false;
  let unregister = () => {};
  /** @type {((reason: string) => void) | null} */
  let picked = null;
  const close = () => {
    if (!up) return false;
    up = false;
    root.dataset.up = '0';
    picked = null;
    const off = unregister;
    unregister = () => {};
    off();
    win?.removeEventListener?.('keydown', onKey, true);
    return true;
  };
  function onKey(/** @type {any} */ e) {
    if (!up || typeof e?.key !== 'string' || e.metaKey || e.ctrlKey || e.altKey || overlayAction(e) !== 'back') return;
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
    e.stopPropagation?.();
    close();
  }
  return {
    root,
    /** Stand with the reasons in the player's language; `onPick(kind)` is told the one pressed, once. */
    show({ onPick }) {
      picked = onPick;
      const pick = (/** @type {string} */ kind) => { const fn = picked; if (close()) fn?.(kind); };
      const cancel = el('button', 'dfreport-btn cancel', t('net.report.cancel', 'Cancel'));
      cancel.type = 'button';
      cancel.addEventListener('click', () => close());
      const rows = HUB_REPORT_KINDS.map((kind) => {
        const b = el('button', 'dfreport-btn', REPORT_KIND_TEXT[/** @type {keyof typeof REPORT_KIND_TEXT} */ (kind)].label());
        b.type = 'button';
        b.dataset.kind = kind;
        b.addEventListener('click', () => pick(kind));
        return b;
      });
      root.replaceChildren(el('h2', 'dfreport-title', t('net.report.pickTitle', 'Report this player for:')), ...rows, cancel);
      root.setAttribute('aria-label', t('net.report.pickTitle', 'Report this player for:'));
      if (!up) {
        up = true;
        unregister = register(() => close());
        win?.addEventListener?.('keydown', onKey, true);
        try { if (doc?.pointerLockElement) doc.exitPointerLock?.(); } catch { /* no lock to let go */ }
      }
      root.dataset.up = '1';
      rows[0]?.focus?.();
    },
    isUp: () => up,
    close,
    destroy() { close(); root.remove?.(); },
  };
}
