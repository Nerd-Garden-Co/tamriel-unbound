// @ts-check
// What every Penwick page is built from: the element maker, the act button the host routes, and the picture and rect.
// The rect rides a data-rect attribute as well as the inline box, because the pin's digest keeps only two inline styles.

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
export const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

/** The pack's own pictures, pack-relative; the mount rewrites it against `import.meta.url`. */
export const TEXTURES = 'vendor/penwick-papers/Textures';
export const texPath = (name) => `${TEXTURES}/${name}.png`;

/** `penwick:<verb>` with its arguments, the press the host routes. */
export const penwickAction = (verb, ...args) => ['penwick', verb, ...args].join(':');

/**
 * A press the host routes.
 * @param {string} cls @param {string} text @param {{ action: string, disabled?: boolean, title?: string|null }} o
 */
export function actButton(cls, text, { action, disabled = false, title = null }) {
  const b = el('button', `act ${cls}`.trim(), text);
  b.setAttribute('type', 'button');
  b.setAttribute('data-action', action);
  if (disabled) b.setAttribute('disabled', '');
  if (title) b.setAttribute('title', title);
  return b;
}

/** Rounded where the two trees must agree to the character: a shared six places, never a float's full tail. */
export const u = (v) => Math.round(v * 1e6) / 1e6;

/** DFU's 320x200 units placed in the page's own box, and pinned. */
export function rect(node, box) {
  const [x, y, w, h] = box.map(u);
  node.setAttribute('data-rect', [x, y, w, h].join(','));
  node.style.setProperty('left', `${x}px`);
  node.style.setProperty('top', `${y}px`);
  node.style.setProperty('width', `${w}px`);
  node.style.setProperty('height', `${h}px`);
  return node;
}

/** A picture of the pack's, placed. */
export function picture(cls, name, box) {
  const img = el('img', cls);
  img.setAttribute('src', texPath(name));
  img.setAttribute('alt', '');
  return rect(img, box);
}

/** A colour the law hands as three floats, as the byte triple the page tints with (null stays null). */
export const tint = (c) => (c ? c.map((v) => Math.round(v * 255)).join(',') : null);

/** An alpha the law hands, rounded the way both trees round it. */
export const alpha = (a) => (a == null ? null : String(u(a)));
