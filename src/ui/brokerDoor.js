// @ts-check
// The one place a host opens the Sigil Broker's window through: a lazy chunk in its own host, shut when the Broker goes.
// The Broker is online's, and online is the enhanced skin's, so there is no classic window to fork to: a page with no document answers null.
import { mountEnhancedChunk } from './enhanced/enhancedChunk.js';
import { registerOverlay } from './enhanced/enhancedOverlays.js';
import { noteFirstUse } from '../systems/tutorials.js';   // TUT1: the first touch of a system pops its tutorial page

/** The overlay standing now, or null. */
let _open = null;
/** Is the Broker's window up. */
export const brokerDoorOpen = () => !!_open && !_open.done;
/** Shut it, if it is up - and say whether it was. */
export function closeBrokerDoor() {
  const was = brokerDoorOpen();
  _open?.dispose();
  return was;
}
/** Draw it again, if it is up (a stone won or dropped under it). */
export const repaintBrokerDoor = () => { _open?.repaint(); };

/**
 * Open the window, as an overlay for the host's slot (townTalk.showOverlay). `deps` is brokerWindow.js's own, less
 * `onExit` - the door's close is the window's way out - and plus `onClose`, the host's word that it is shut.
 * @param {any} deps
 * @returns {any} the overlay, or null with no document
 */
export function createBrokerOverlay(deps) {
  noteFirstUse('sigil-sets');   // TUT1: the Sigil Broker is where the sets are traded
  if (typeof document === 'undefined') return null;
  _open?.dispose();
  let fired = false;
  let view = null;
  const host = document.createElement('div');
  host.id = 'broker-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  let unregister = () => {};
  const close = () => {
    if (fired) return;
    unregister();
    view?.unmount();
    view = null;
    host.remove();
    fired = true;   // last: `done` must not read true while the DOM is up
    if (_open === overlay) _open = null;
    deps.onClose?.();
  };
  unregister = registerOverlay(close);
  const overlay = {
    isChoiceWindow: true,
    get done() { return fired; },
    input() { /* the window's own capture keydown owns the keyboard */ },
    click() { /* the window is a fixed div over the canvas; pointers never get here */ },
    wheel() { /* its list scrolls itself */ },
    hover() { /* its own :hover */ },
    tick() { /* its own clock repaints it */ },
    draw() { /* DOM, not canvas */ },
    dispose() { close(); },
    repaint() { view?.repaint(); },
  };
  _open = overlay;
  mountEnhancedChunk({
    load: () => import('./brokerWindow.js'),
    mount: ({ mountBrokerWindow }) => { view = mountBrokerWindow(host, { ...deps, onExit: close }); },
    alive: () => !fired, host, onDismiss: () => { close(); }, label: 'broker',
  });
  return overlay;
}
