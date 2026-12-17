// @ts-check
// THE LIVE EVENT'S TIMER LINE: one small line under the HUD's top while a timed hold runs (net/liveEvents.js timer),
// gone when none does. Words only - no art.

const CSS = `#eventHud{position:fixed;top:8px;left:50%;transform:translateX(-50%);font:14px/1.3 monospace;color:#f3e6c4;background:rgba(0,0,0,.55);padding:3px 10px;border-radius:3px;pointer-events:none;z-index:30;letter-spacing:.5px}`;

/** @param {{ timer: () => string|null }} store @param {{ parent?: HTMLElement, every?: number, doc?: Document }} [opts] */
export function mountEventHud(store, { parent = document.body, every = 1000, doc = document } = {}) {
  const el = doc.createElement('div');
  el.id = 'eventHud';
  const style = doc.createElement('style');
  style.textContent = CSS;
  el.append(style);
  const line = doc.createElement('span');
  el.append(line);
  el.style.display = 'none';
  parent.append(el);
  let last = '';
  const update = () => {
    const text = store.timer() ?? '';
    if (text === last) return;
    last = text;
    line.textContent = text;
    el.style.display = text ? '' : 'none';
  };
  const tick = setInterval(update, every);
  update();
  return { el, update, unmount: () => { clearInterval(tick); el.remove(); } };
}
