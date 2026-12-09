// The code of conduct as a player meets it: a card over the game the first time they send a chat line, and again when the code changes.
// "I agree" keeps the agreement on this device, by the code's version; "Not now" closes the card and the waiting line stays in the field, unsent.
// The card takes the pointer while it stands, so a press on it is the card's and never a swing.
// It is an enhanced window like the rest: on the overlay stack, Escape is Not now, and the pointer lock is let go so the mouse can reach it.
import { CONDUCT_VERSION, conductTitle, conductRules, conductConsequence, conductAgreeLabel, conductLaterLabel } from '../net/safety/conduct.js';
import { registerOverlay } from './enhanced/enhancedOverlays.js';   // AUDIT SAFE CLIENT-10: the stack every enhanced window stands on
import { overlayAction } from './input.js';   // AUDIT SAFE CLIENT-10: Escape as the windows read it ('back')

export const CONDUCT_STYLE_ID = 'dagger-conduct-style';
export const CONDUCT_CSS = `
.dfconduct { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 30; display: none;
  flex-direction: column; gap: 10px; width: min(460px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto;
  box-sizing: border-box; padding: 16px 18px; background: rgba(16, 18, 22, .97); border: 1px solid #6b5a3a; border-radius: 6px;
  color: #e9e4d9; font-family: inherit; box-shadow: 0 8px 28px rgba(0, 0, 0, .55); }
.dfconduct[data-up="1"] { display: flex; }
.dfconduct-title { font-size: 17px; font-weight: 600; color: #e8c46a; margin: 0; }
.dfconduct-rules { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 13px; line-height: 1.4; }
.dfconduct-after { margin: 0; font-size: 12px; line-height: 1.4; color: #b9a99a; }
.dfconduct-row { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
.dfconduct-btn { min-height: 32px; padding: 4px 14px; border-radius: 3px; border: 1px solid #6b5a3a; background: #2b323b;
  color: #e9e4d9; font: inherit; font-size: 13px; cursor: pointer; }
.dfconduct-btn.yes { background: #6b5a3a; }
.dfconduct-btn:hover { background: #e8c46a; color: #0e1013; }
.dfconduct.touch .dfconduct-btn { min-height: 44px; padding: 8px 16px; }
`;

/**
 * @param {object} o
 * @param {() => void} o.agree  the player agreed: the host keeps it, and the line that waited goes on their next Enter
 * @param {() => void} [o.later]  the player put it off: the line stays in the field
 * @param {boolean} [o.touch]
 * @param {Document} [o.doc]
 * @param {any} [o.win]  the window its Escape is read on (capture)
 * @param {(close: () => void) => () => void} [o.register]  the overlay stack's door (enhancedOverlays.js registerOverlay)
 */
export function createConductCard({ agree, later = () => {}, touch = false, doc = document, win = globalThis, register = registerOverlay }) {
  if (doc?.getElementById && !doc.getElementById(CONDUCT_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = CONDUCT_STYLE_ID;
    st.textContent = CONDUCT_CSS;
    (doc.head ?? doc.body)?.append(st);
  }
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div', `dfconduct${touch ? ' touch' : ''}`);
  root.dataset.up = '0';
  root.setAttribute('role', 'dialog');
  const title = el('h2', 'dfconduct-title');
  const rules = el('ul', 'dfconduct-rules');
  const after = el('p', 'dfconduct-after');
  const row = el('div', 'dfconduct-row');
  const no = el('button', 'dfconduct-btn'); no.type = 'button';
  const yes = el('button', 'dfconduct-btn yes'); yes.type = 'button';
  row.append(no, yes);
  root.append(title, rules, after, row);
  root.setAttribute('aria-label', conductTitle());
  doc.body?.append(root);
  const swallow = (e) => e.stopPropagation();   // a press on the card is the card's - never a swing
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) root.addEventListener(t, swallow);
  let up = false;
  let unregister = () => {};
  /** AUDIT SAFE CLIENT-10: down, off the stack and out of the keyboard - THE SLOT IS EMPTIED BEFORE THE OCCUPANT IS TOLD
   *  an answer runs after this, and a close from any door answers once. True when it stood. */
  const close = () => {
    if (!up) return false;
    up = false;
    root.dataset.up = '0';
    const off = unregister;
    unregister = () => {};
    off();
    win?.removeEventListener?.('keydown', onKey, true);
    return true;
  };
  const answer = (/** @type {() => void} */ fn) => { if (close()) fn(); };
  /** AUDIT SAFE CLIENT-10: Escape is Not now - the card's, never the pause menu's or the game's. */
  function onKey(/** @type {any} */ e) {
    if (!up || typeof e?.key !== 'string' || e.metaKey || e.ctrlKey || e.altKey || overlayAction(e) !== 'back') return;
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
    e.stopPropagation?.();
    answer(later);
  }
  yes.addEventListener('click', () => answer(agree));
  no.addEventListener('click', () => answer(later));
  return {
    root,
    /** Stand, in the player's language as it is now. */
    show() {
      title.textContent = conductTitle();
      rules.replaceChildren(...conductRules().map((r) => el('li', 'dfconduct-rule', r)));
      after.textContent = conductConsequence();
      yes.textContent = conductAgreeLabel();
      no.textContent = conductLaterLabel();
      if (!up) {
        up = true;
        unregister = register(() => answer(later));   // AUDIT SAFE CLIENT-10: the QuickDial key puts it away, as Not now
        win?.addEventListener?.('keydown', onKey, true);
        try { if (doc?.pointerLockElement) doc.exitPointerLock?.(); } catch { /* no lock to let go */ }
      }
      root.dataset.up = '1';
      yes.focus?.();
    },
    /** Whether it stands. */
    isUp: () => up,
    close,
    destroy() { close(); root.remove?.(); },
  };
}

/** The pref an agreement is kept under on this device: the version of the code the player agreed to. The Go account keeps
 *  none, so a new device asks once. */
export const CONDUCT_AGREED_PREF = 'conductAgreed';
/**
 * The door before a player's line goes out. `asks()` is false while the code as it stands is agreed; otherwise the card
 * stands and the caller keeps the line in the field, and "I agree" lets the next Enter send it. The card is made the first
 * time it is needed, so a player who agreed never builds it.
 * @param {{ getPref: (k: string) => any, setPref: (k: string, v: any) => any, touch?: boolean, make?: typeof createConductCard }} o
 */
export function createConductGate({ getPref, setPref, touch = false, make = createConductCard }) {
  /** @type {ReturnType<typeof createConductCard> | null} */
  let card = null;
  return {
    asks() {
      if (getPref(CONDUCT_AGREED_PREF) === CONDUCT_VERSION) return false;
      card ??= make({ agree: () => { setPref(CONDUCT_AGREED_PREF, CONDUCT_VERSION); }, touch });
      card.show();
      return true;
    },
    isUp: () => !!card?.isUp(),
  };
}