// The support marks are the brands' own vector shapes, filled with the kit's brass at rest and gold under the pointer.
// Ko-fi sits beside Patreon, and the site carries no raster.

/** One mark's inline SVG, filled with the current colour (the link's CSS sets `fill`). */
export function supportMarkSvg(id) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `supmark supmark-${id}`);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', id === 'kofi' ? KOFI_PATH : PATREON_PATH);
  svg.append(path);
  return svg;
}

/** Patreon (simple-icons monochrome, the brand's "P" disc). */
const PATREON_PATH = 'M22.957 7.21c-.004-3.064-2.391-5.576-5.191-6.482-3.478-1.125-8.064-.962-11.384.604C2.357 3.231 1.093 7.391 1.046 11.54c-.039 3.411.302 12.396 5.369 12.46 3.765.047 4.326-4.804 6.068-7.141 1.24-1.662 2.836-2.132 4.801-2.618 3.376-.836 5.678-3.501 5.673-7.031Z';

/** Ko-fi (simple-icons monochrome, the brand's mug). */
const KOFI_PATH = 'M11.351 2.715c-2.7 0-4.986.025-6.83.26C2.078 3.285 0 5.154 0 8.61c0 3.506.182 6.13 1.585 8.493 1.584 2.701 4.233 4.182 7.662 4.182h.83c4.209 0 6.494-2.234 7.637-4a9.5 9.5 0 0 0 1.091-2.338C21.792 14.688 24 12.22 24 9.208v-.415c0-3.247-2.13-5.507-5.792-5.87-1.558-.156-2.65-.208-6.857-.208m0 1.947c4.208 0 5.09.052 6.571.182 2.624.311 4.13 1.584 4.13 4v.39c0 2.156-1.792 3.844-3.87 3.844h-.935l-.156.649c-.208 1.013-.597 1.818-1.039 2.546-.909 1.428-2.545 3.064-5.922 3.064h-.805c-2.571 0-4.831-.883-6.078-3.195-1.09-2-1.298-4.155-1.298-7.506 0-2.181.857-3.402 3.012-3.714 1.533-.233 3.559-.26 6.39-.26m6.547 2.287c-.416 0-.65.234-.65.546v2.935c0 .311.234.545.65.545 1.324 0 2.051-.754 2.051-2s-.727-2.026-2.052-2.026m-10.39.182c-1.818 0-3.013 1.48-3.013 3.142 0 1.533.858 2.857 1.949 3.897.727.701 1.87 1.429 2.649 1.896a1.47 1.47 0 0 0 1.507 0c.78-.467 1.922-1.195 2.623-1.896 1.117-1.039 1.974-2.364 1.974-3.897 0-1.662-1.247-3.142-3.039-3.142-1.065 0-1.792.545-2.338 1.298-.493-.753-1.246-1.298-2.312-1.298';

/** @typedef {object} SupportAsk
 * @property {string} id     the class suffix both doors draw the mark by (`supmark-${id}`)
 * @property {string} name   the platform's own name
 * @property {string} label  what a link to it says, the site's words and the door's tooltip alike
 * @property {string} url    where the ask goes
 */

/** @type {readonly SupportAsk[]} The asks, in the order both doors show them - Patreon first. */
export const SUPPORT_ASKS = Object.freeze([
  Object.freeze({ id: 'patreon', name: 'Patreon', label: 'Support on Patreon', url: 'https://www.patreon.com/c/TamrielUnbound' }),
  Object.freeze({ id: 'kofi', name: 'Ko-fi', label: 'Support on Ko-fi', url: 'https://ko-fi.com/tamrielunbound' }),
]);

/** Both marks, as the site's corner and the door's icons draw them: brass at rest, gold under the pointer. */
export const SUPPORT_MARKS_CSS = `/* SUPPORT1/ACCURATE-ICONS: the asks' marks (ui/supportAsks.js) - true brand vectors */
.supmark { fill: var(--brass); width: 24px; height: 24px; display: block; flex: none; }
a:hover > .supmark, a:focus-visible > .supmark { fill: rgb(243,239,44); }
`;
