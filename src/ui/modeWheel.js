// @ts-check
// MODE-WHEEL (a recorded departure; the player: "change the interaction model (steal, info, etc)
// into something more palatable and streamlined with easy input"): THE INTERACTION-MODE WHEEL.
//
// DFU picks PlayerActivate's mode with four keys (F1-F4: Steal, Grab, Info, Talk - PlayerActivate.cs:221-228), far
// from the movement hand, with nothing on screen to say which is which. The wheel is one held key instead: HOLD the
// ModeWheel action (Left Alt by default - CROUCH-SNEAK freed it), FLICK the mouse toward a mode, LET GO to choose.
// Talk is up, Grab right, Steal down, Info left. A release inside the dead zone - no flick, or the mouse brought back
// to the middle - keeps the mode; a click while it is open chooses at once and is the wheel's, never an activation or
// a swing in the old mode. The mode itself is not
// touched here: the host's `pick` is ChangeInteractionMode (townTalk.js setMode, dungeon.js's own copy), so the
// mid-screen line, the SENSE1 asks and the no-op on the same mode stay that function's.
//
// The four mode actions keep their rows (unbound by default) and still set the mode directly; the pad's NextMode
// and the touch cycle button are untouched.
//
// THE MOUSE IS THE WHEEL'S WHILE IT IS OPEN. It hears the window's own mousemove (pointer locked or freed - AUDIT:
// a host's look path returns early on a freed cursor, so steering through it left a freed wheel unaimable), and a
// host's look asks `isOpen()` first and turns no camera while it answers true (scenes/world.js, scenes/exterior.js,
// scenes/dungeon.js - the three hosts that own a look; worldModes.js and dungeonContext.js ride world.js's and
// dungeon.js's). It opens on a KEY's press: a pad picks the mode with its NextMode, not the wheel.
//
// The face is a DOM overlay in the enhanced tokens (with fallbacks, so the classic skin draws it too), centred on the
// screen, pointer-events none. It exists only while the key is held.

import { getInteractionMode } from '../player/interactionMode.js';

/** The four spokes, clockwise from the top: [mode, label]. */
export const MODE_WHEEL_SPOKES = Object.freeze([
  Object.freeze(['dialogue', 'Talk']),
  Object.freeze(['grab', 'Grab']),
  Object.freeze(['steal', 'Steal']),
  Object.freeze(['info', 'Info']),
]);

/** the PAD's wheel carries three more spokes on the
 *  diagonals, ACTS rather than modes, so the whistle, the rod and the bait reach a pad with no button of their own:
 *  [action, label], clockwise from up-right (up-left stays empty). The pad's pick is the action itself, pressed as its
 *  own key by the poller (ui/gamepadInput.js), never a mode. The mouse's wheel keeps its four: a flick is coarser than a
 *  stick's lean, and the three have keyboard keys. Mirrored in crates/tuo-settings keybinds/plus_pad.rs. */
export const PAD_WHEEL_ACTS = Object.freeze([
  Object.freeze(['HorseWhistle', 'Whistle']),
  Object.freeze(['FishingRod', 'Rod']),
  Object.freeze(['FishingBait', 'Bait']),
]);
/** The pad's eight sectors, from the right round clockwise (screen axes): a spoke or null for the empty up-left. */
const PAD_SECTORS = Object.freeze(['grab', 'FishingRod', 'steal', 'FishingBait', 'info', null, 'dialogue', 'HorseWhistle']);

/** How far (CSS px of raw mouse movement) the flick must travel before a spoke is chosen, and the most the pointer
 *  is allowed to wander - so a flick back the other way changes the choice at once instead of unwinding a long arm. */
export const MODE_WHEEL_DEAD_ZONE = 18;
export const MODE_WHEEL_MAX_ARM = 60;

/** The spoke a flick of (dx, dy) points at - screen axes, +y down - or null inside the dead zone. Quadrants are
 *  centred on the spokes: up within 45 degrees is Talk, and so round. On the PAD's wheel (`pad`) the circle is eight
 *  sectors of 45 degrees centred on the seven spokes and the empty up-left (CONTROLS-1); a floor over the sector
 *  index, as the Rust twin takes it, so a lean on a boundary lands the same both ends. */
export function spokeOf(dx, dy, deadZone = MODE_WHEEL_DEAD_ZONE, pad = false) {
  if (!(Math.hypot(dx, dy) >= deadZone)) return null;
  if (pad) {
    const a = Math.atan2(dy, dx) * 180 / Math.PI;
    const k = ((Math.floor((a + 22.5) / 45) % 8) + 8) % 8;
    return PAD_SECTORS[k];
  }
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 'dialogue' : 'steal';
  return dx > 0 ? 'grab' : 'info';
}

/**
 * THE wheel - one player, one wheel (the interactionMode.js idiom), so its two window listeners are attached once,
 * on the first open, and never leak across host rebuilds. `doc` is injectable for tests; without a document the
 * wheel still picks, it only draws nothing.
 */
export function createModeWheel(doc = globalThis.document ?? null) {
  let open = false;
  let code = null;   // the key that opened it - its release is the choice
  let pad = false;   // CONTROLS-1: opened on the pad's own code - the eight-sector wheel with the three acts
  let pick = null;   // the opening host's ChangeInteractionMode
  let x = 0, y = 0;
  let spoke = null;
  let root = null;
  let listening = false;
  const swallowUp = new Set();   // the buttons whose press confirmed a choice - their release is the wheel's too
  const cells = new Map();

  function build() {
    if (root || !doc?.createElement) return;
    root = doc.createElement('div');
    root.className = 'mode-wheel';
    root.setAttribute('aria-hidden', 'true');
    Object.assign(root.style, {
      position: 'fixed', left: '50%', top: '50%', width: '200px', height: '200px', margin: '-100px 0 0 -100px',
      borderRadius: '50%', pointerEvents: 'none', zIndex: '40', display: 'none',
      background: 'radial-gradient(circle, rgba(14,16,19,0.15) 0 22%, rgba(14,16,19,0.72) 23% 100%)',
      border: '1px solid var(--iron, #2b323b)', boxShadow: '0 0 24px rgba(0,0,0,0.5)',
      font: '600 15px var(--data, system-ui, sans-serif)', letterSpacing: '0.08em', textTransform: 'uppercase',
    });
    const at = { dialogue: [50, 16], grab: [84, 50], steal: [50, 84], info: [16, 50], HorseWhistle: [74, 26], FishingRod: [74, 74], FishingBait: [26, 74] };
    for (const [mode, label] of [...MODE_WHEEL_SPOKES, ...PAD_WHEEL_ACTS]) {
      const c = doc.createElement('div');
      c.textContent = label;
      Object.assign(c.style, {
        position: 'absolute', left: `${at[mode][0]}%`, top: `${at[mode][1]}%`, transform: 'translate(-50%, -50%)',
        padding: '4px 8px', borderRadius: '3px', color: 'var(--dim, #9a9486)', whiteSpace: 'nowrap',
      });
      root.append(c);
      cells.set(mode, c);
    }
    doc.body?.append(root);
  }

  function listen() {
    const win = doc?.defaultView;
    if (listening || !win?.addEventListener) return;
    listening = true;
    // the key's release reaches here whoever else hears it, and a lost focus (alt-tab - Alt is the default key)
    // closes the wheel WITHOUT choosing, so a key whose keyup the page never saw does not leave it standing
    win.addEventListener('keyup', (e) => { release(e); });
    win.addEventListener('blur', () => close(false));
    win.addEventListener('mousemove', (e) => { look(e.movementX, e.movementY); });
    // AUDIT: a click while it is open CONFIRMS, and is the wheel's - caught in the capture phase, ahead of every host's
    // own window listener, so it is never also an activation or a swing in the mode being left; its release goes too
    win.addEventListener('mousedown', (e) => {
      if (!open) return;
      e.preventDefault(); e.stopImmediatePropagation();
      swallowUp.add(e.button);
      close(true);
    }, true);
    win.addEventListener('mouseup', (e) => {
      if (!swallowUp.delete(e.button)) return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
  }

  function paint() {
    if (!root) return;
    root.style.display = open ? 'block' : 'none';
    if (!open) return;
    const now = getInteractionMode();
    for (const [mode, c] of cells) {
      const act = PAD_WHEEL_ACTS.some(([a]) => a === mode);
      c.style.display = act && !pad ? 'none' : '';   // CONTROLS-1: the acts are the pad's wheel's alone
      const lit = mode === (spoke ?? now);
      c.style.color = lit ? 'var(--bone, #e9e4d9)' : 'var(--dim, #9a9486)';
      c.style.background = lit ? 'var(--brass, #c08a3e)' : 'transparent';
      c.style.textDecoration = mode === now ? 'underline' : 'none';
    }
  }

  function close(choose) {
    if (!open) return;
    open = false;
    const chosen = spoke, to = pick;
    code = null; pick = null; spoke = null; pad = false;
    paint();
    if (choose && chosen && to) to(chosen);
  }

  /** The ModeWheel action's press, already past the host's pause gate. `onPick` is the host's ChangeInteractionMode;
   *  `e.code` is remembered, and its release chooses. A repeat (the held key's auto-repeat) is no new press. */
  function press(e, onPick) {
    if (open || e?.repeat || typeof onPick !== 'function') return false;
    open = true;
    code = e?.code ?? null;
    pad = code === PAD_WHEEL_CODE;
    pick = onPick;
    x = 0; y = 0; spoke = null;
    listen();
    build();
    paint();
    return true;
  }

  /** A release: the opening key's chooses; any other is not the wheel's. */
  function release(e) {
    if (!open || (code != null && e?.code !== code)) return false;
    close(true);
    return true;
  }

  /** CTRL-2: a stick's lean while open (the pad's wheel, ui/gamepadInput.js): the arm is SET to the lean, never
   *  accumulated - the stick's rest is the middle, so letting it go drops the choice as bringing the mouse back does,
   *  and a lean under the dead zone (18 of the 60 px arm: three tenths of the throw) chooses nothing. Screen axes. */
  function aim(nx, ny) {
    if (!open) return false;
    x = (nx || 0) * MODE_WHEEL_MAX_ARM; y = (ny || 0) * MODE_WHEEL_MAX_ARM;
    const r = Math.hypot(x, y);
    if (r > MODE_WHEEL_MAX_ARM) { x *= MODE_WHEEL_MAX_ARM / r; y *= MODE_WHEEL_MAX_ARM / r; }
    const s = spokeOf(x, y, MODE_WHEEL_DEAD_ZONE, pad);
    if (s !== spoke) { spoke = s; paint(); }
    return true;
  }

  /** The mouse's delta while open: steers the wheel and answers true. Back inside the dead zone the choice is
   *  dropped (AUDIT: a mistaken flick is undone by bringing the mouse back, not only by alt-tabbing). */
  function look(dx, dy) {
    if (!open) return false;
    x += dx || 0; y += dy || 0;
    const r = Math.hypot(x, y);
    if (r > MODE_WHEEL_MAX_ARM) { x *= MODE_WHEEL_MAX_ARM / r; y *= MODE_WHEEL_MAX_ARM / r; }
    const s = spokeOf(x, y, MODE_WHEEL_DEAD_ZONE, pad);
    if (s !== spoke) { spoke = s; paint(); }
    return true;
  }

  return {
    press, release, look, aim,
    cancel: () => close(false),
    isOpen: () => open,
    spoke: () => spoke,
  };
}

/** The one wheel every host opens. */
export const modeWheel = createModeWheel();

/** The action that opens it (systems/inputActions.js). */
export const MODE_WHEEL_ACTION = 'ModeWheel';

/** CTRL-2: the "key" the pad's d-pad-up hold opens the wheel with (ui/gamepadInput.js) - no keyboard key carries
 *  this code, so a real key's release never chooses for the pad, and the pad's never for a key. */
export const PAD_WHEEL_CODE = 'Pad:DpadUp';
