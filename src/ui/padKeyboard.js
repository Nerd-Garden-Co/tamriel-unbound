// The controller keyboard: a text field that takes focus while the pad is live raises a grid of keys over it.
// Valve's Deck review wants text entry without Steam's keyboard, and a pad off Steam has no fallback otherwise.
// The poller hands it every press while it is up, so no world key fires under a typed letter.
// createPadKeyboard is the pure law a test executes; attachPadKeyboard is the DOM.
import { padFamily } from './padGlyphs.js';
import { hdGlyphSvg, hdGlyphName } from './padGlyphsHD.js';
import { isTextEntryTarget } from './input.js';

/** The grid, lower case; shift upper-cases a letter and leaves the rest. */
export const PAD_KEY_ROWS = Object.freeze([
  Object.freeze(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']),
  Object.freeze(['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p']),
  Object.freeze(['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '\'']),
  Object.freeze(['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/']),
  Object.freeze(['-', '@', '!', '?', ':', '_', '(', ')', ';', '"']),
]);
/** A number field's grid: the digits alone. A `type=number` input blanks itself on any other character (the browser's
 *  own sanitising), and a how-many or a price wants nothing else. */
export const PAD_KEY_ROWS_NUMERIC = Object.freeze([PAD_KEY_ROWS[0]]);
/** The rows a field takes: digits for a number field (`type=number`, or `inputmode` numeric/decimal), else the grid. */
export function padKeyRowsFor(field) {
  const type = String(field?.type ?? '').toLowerCase(), mode = String(field?.inputMode ?? '').toLowerCase();
  return type === 'number' || mode === 'numeric' || mode === 'decimal' ? PAD_KEY_ROWS_NUMERIC : PAD_KEY_ROWS;
}
/** The pad codes the keyboard reads. */
export const PAD_KEYBOARD_BUTTONS = Object.freeze({
  JoystickButton0: 'type', JoystickButton1: 'backspace', JoystickButton2: 'space', JoystickButton3: 'shift',
  JoystickButton7: 'done', JoystickButton6: 'cancel',
  JoystickAxis7Button0: 'up', JoystickAxis7Button1: 'down', JoystickAxis6Button1: 'left', JoystickAxis6Button0: 'right',
});
/** The prompt bar's rows while it is up. */
export const PAD_KEYBOARD_PROMPTS = Object.freeze([
  [['Dpad', 'StickL'], 'Pick'], [['JoystickButton0'], 'Type'], [['JoystickButton1'], 'Delete'], [['JoystickButton2'], 'Space'],
  [['JoystickButton3'], 'Shift'], [['JoystickButton7'], 'Done'], [['JoystickButton6'], 'Cancel'],
]);
/** A stick lean past this moves the caret; it repeats after STICK_REPEAT_S. */
export const STICK_PICK = 0.6;
export const STICK_REPEAT_S = 0.22;

/** The pure keyboard: a caret over the rows, a shift latch, and the edits it answers for each press. */
export function createPadKeyboard({ rows = PAD_KEY_ROWS } = {}) {
  const st = { row: Math.min(1, rows.length - 1), col: 0, shift: false, stickT: 0, stickHeld: false };   // the letters' first row; a digits-only grid has none
  const at = () => rows[st.row][st.col];
  return {
    rows,
    caret: () => [st.row, st.col],
    shifted: () => st.shift,
    key: () => (st.shift ? at().toUpperCase() : at()),
    /** Move the caret, wrapping; a shorter row clamps the column. */
    move(dir) {
      if (dir === 'up') st.row = (st.row + rows.length - 1) % rows.length;
      else if (dir === 'down') st.row = (st.row + 1) % rows.length;
      else if (dir === 'left') st.col = (st.col + rows[st.row].length - 1) % rows[st.row].length;
      else if (dir === 'right') st.col = (st.col + 1) % rows[st.row].length;
      st.col = Math.min(st.col, rows[st.row].length - 1);
      return [st.row, st.col];
    },
    /** A pad code's edge: the edit to make, or null. Shift is spent by the next letter. */
    press(code) {
      const what = PAD_KEYBOARD_BUTTONS[code];
      if (!what) return null;
      if (what === 'up' || what === 'down' || what === 'left' || what === 'right') { this.move(what); return { kind: 'move', at: [st.row, st.col] }; }
      if (what === 'type') { const ch = this.key(); st.shift = false; return { kind: 'char', ch }; }
      if (what === 'shift') { st.shift = !st.shift; return { kind: 'shift', on: st.shift }; }
      if (what === 'space') return { kind: 'char', ch: ' ' };
      return { kind: what };
    },
    /** The left stick as a d-pad: one step on the lean, then one every STICK_REPEAT_S while it stays leant. */
    stick(h, v, dt) {
      const m = Math.hypot(h, v);
      if (m < STICK_PICK) { st.stickHeld = false; st.stickT = 0; return null; }
      if (st.stickHeld) { st.stickT -= dt; if (st.stickT > 0) return null; }
      st.stickHeld = true; st.stickT = STICK_REPEAT_S;
      const dir = Math.abs(h) > Math.abs(v) ? (h > 0 ? 'right' : 'left') : (v > 0 ? 'up' : 'down');
      return this.press({ up: 'JoystickAxis7Button0', down: 'JoystickAxis7Button1', left: 'JoystickAxis6Button1', right: 'JoystickAxis6Button0' }[dir]);
    },
  };
}

/** Write an edit into a field: an <input>/<textarea> by value, a contenteditable by text. */
export function applyEdit(el, edit) {
  if (!el || !edit) return false;
  const isInput = typeof el.value === 'string';
  const get = () => (isInput ? el.value : el.textContent ?? '');
  const set = (v) => { if (isInput) el.value = v; else el.textContent = v; el.dispatchEvent?.(new (globalThis.Event ?? Object)('input', { bubbles: true })); };
  if (edit.kind === 'char') { set(get() + edit.ch); return true; }
  if (edit.kind === 'backspace') { set(get().slice(0, -1)); return true; }
  return false;
}

export function finishPadKeyboardField(field, done = false) {
  if (!field) return false;
  if (done) field.dispatchEvent?.(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
  field.blur?.();
  return true;
}


let _api = null;
/** The poller reads the live keyboard through this. */
export const padKeyboardApi = () => _api;

const ID = 'pad-keyboard';
const CSS = `#${ID} { position: fixed; left: 50%; bottom: 64px; transform: translateX(-50%); z-index: 2147483000; background: rgba(14,12,9,0.94); border: 2px solid #b08a4a; border-radius: 8px; padding: 10px 12px; font: 15px/1.2 monospace; color: #ece3c8; display: none; }
#${ID}.on { display: block; }
#${ID} .echo { min-height: 1.3em; margin-bottom: 8px; padding: 2px 6px; background: #000; border: 1px solid #5c4526; white-space: pre; overflow: hidden; }
#${ID} .row { display: flex; gap: 4px; margin: 3px 0; }
#${ID} .k { width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid #5c4526; border-radius: 4px; background: #1b1812; }
#${ID} .k.at { outline: 2px solid #e8c374; background: #3a352c; }
#${ID} .legend { display: flex; gap: 10px; margin-top: 8px; font-size: 12px; opacity: 0.85; }
#${ID} .legend img { width: 18px; height: 18px; vertical-align: middle; }`;

/**
 * The DOM keyboard. Comes up on focusin of a text field while the pad is the live device (padFamily() is set) and
 * goes down on 'done' / 'cancel' / the field losing focus. Returns { open(), frame({ edges, axes, dt }), dispose() }.
 */
export function attachPadKeyboard({ doc = globalThis.document } = {}) {
  if (!doc?.body) return null;
  // Steam Deck desktop mode: Steam+X (the OS virtual keyboard) does not open there,
  // so our custom keyboard is the fallback. The null-field freeze was fixed at frame().
  let kb = createPadKeyboard();
  let field = null, el = null;
  const node = () => {
    if (el?.isConnected) return el;
    if (!doc.getElementById(`${ID}-style`)) { const st = doc.createElement('style'); st.id = `${ID}-style`; st.textContent = CSS; doc.head?.append(st); }
    el = doc.createElement('div'); el.id = ID; el.setAttribute('aria-hidden', 'true'); doc.body.append(el);
    return el;
  };
  const paint = () => {
    const n = node();
    n.textContent = '';
    const echo = doc.createElement('div'); echo.className = 'echo'; echo.textContent = field ? (typeof field.value === 'string' ? field.value : field.textContent ?? '') : ''; n.append(echo);
    const [cr, cc] = kb.caret();
    kb.rows.forEach((row, r) => {
      const d = doc.createElement('div'); d.className = 'row';
      row.forEach((ch, c) => { const k = doc.createElement('span'); k.className = `k${r === cr && c === cc ? ' at' : ''}`; k.textContent = kb.shifted() ? ch.toUpperCase() : ch; d.append(k); });
      n.append(d);
    });
    const legend = doc.createElement('div'); legend.className = 'legend';
    const fam = padFamily() ?? 'xbox';
    for (const [codes, words] of PAD_KEYBOARD_PROMPTS) {
      const s = doc.createElement('span');
      for (const c of codes) { const img = doc.createElement('img'); img.alt = hdGlyphName(fam, c); img.src = hdGlyphSvg(fam, c, { size: 36 }) ?? ''; s.append(img); }
      s.append(doc.createTextNode(` ${words}`)); legend.append(s);
    }
    n.append(legend);
    n.classList.add('on');
  };
  const close = () => { field = null; el?.classList.remove('on'); };
  const onFocusIn = (e) => {
    if (!padFamily() || !isTextEntryTarget(e.target)) return;
    field = e.target; kb = createPadKeyboard({ rows: padKeyRowsFor(field) }); paint();
  };
  const onFocusOut = (e) => { if (e.target === field) close(); };
  doc.addEventListener('focusin', onFocusIn);
  doc.addEventListener('focusout', onFocusOut);
  const api = {
    open: () => !!field,
    /** `edges` the pad codes newly down this frame, `axes` Unity's (1/2 the left stick). */
    frame({ edges = [], axes = null, dt = 0 } = {}) {
      if (!field) return;
      const edits = edges.map((c) => kb.press(c)).filter(Boolean);
      const lean = axes ? kb.stick(axes[1] ?? 0, axes[2] ?? 0, dt) : null;
      if (lean) edits.push(lean);
      for (const ed of edits) {
        const f = field;   // capture: a dispatchEvent below may synchronously fire focusout and close() before blur
        if (ed.kind === 'done' || ed.kind === 'cancel') { finishPadKeyboardField(f, ed.kind === 'done'); close(); return; }
        if (f) applyEdit(f, ed);
      }
      if (edits.length) paint();
    },
    dispose() { doc.removeEventListener('focusin', onFocusIn); doc.removeEventListener('focusout', onFocusOut); close(); el?.remove?.(); el = null; if (_api === api) _api = null; },
  };
  _api = api;
  return api;
}
