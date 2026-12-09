// @ts-check
// MB-U: Telescope 1 (Asesino), from its shipped source (vendor/telescope/*.cs): a telescope sold on every
// alchemist's shelf, used from the pack to zoom the view by a ladder of magnifications, a black lens round it, the player
// held still while they look. Its art is Daggerfall's own (TEXTURE.208 record 4); the keys are the mod's dropdowns.

import { modSetting } from './modSettings.js';
import { BUILDING_TYPES } from '../world/buildingNames.js';

export const VENDOR = 'telescope';
export const telescopeOn = () => modSetting(VENDOR, 'Enabled') === true;

export const CLASS_NAME = 'Telescope';
export const TELESCOPE_ARCHIVE = 208;
export const TELESCOPE_RECORD = 4;
export const DEFAULT_PRICE = 10000;
export const UNDERWATER_TEXT = 'Telescope does not work under water.';

/** Telescope(): QuestItems' first template with the mod's own name, art and price; stackable (IsStackable true). */
export const makeTelescope = (price = DEFAULT_PRICE) => Object.freeze({
  group: 'QuestItems', templateIndex: 0, className: CLASS_NAME, shortName: CLASS_NAME, value: price, stackable: true,
  worldTextureArchive: TELESCOPE_ARCHIVE, worldTextureRecord: TELESCOPE_RECORD,
});
export const isTelescope = (item) => item?.className === CLASS_NAME;

/** CheckAlchemist (_startTelescopes.cs:238-249): every open alchemist's shelves carry one - the readme's "high quality"
 *  is not in the code. AddStock: a shelf already holding one gets no second. */
export const telescopeOnShelf = (buildingType, insideOpenShop = true) => insideOpenShop && buildingType === BUILDING_TYPES.Alchemist;
export function stockTelescope(shelf, price = DEFAULT_PRICE) {
  if (shelf.some(isTelescope)) return shelf;
  return [...shelf, makeTelescope(price)];
}

/** AssignFromDropDown (.cs:178-247): the fifteen named keys, then the letters by their index past 50. */
export const KEY_OPTIONS = Object.freeze([
  ['End', 'End'], ['Delete', 'Delete'], ['Home', 'Home'], ['Insert', 'Insert'], ['PageUp', 'Page Up'], ['PageDown', 'Page Down'],
  ['ArrowUp', 'Up Arrow'], ['ArrowDown', 'Down Arrow'], ['ArrowLeft', 'Left Arrow'], ['ArrowRight', 'Right Arrow'],
  ['F8', 'F8'], ['F9', 'F9'], ['F10', 'F10'], ['F11', 'F11'], ['F12', 'F12'],
]);
export function keyFromDropDown(index) {
  const i = Number.isInteger(index) ? index : 0;
  if (i >= 0 && i < KEY_OPTIONS.length) return { code: KEY_OPTIONS[i][0], word: KEY_OPTIONS[i][1] };
  const letter = String.fromCharCode(i + 50);
  return { code: `Key${letter}`, word: letter };
}

/**
 * PopulateZoomLevel (.cs:319-348): sixteen magnifications - 1..10 by one, then by five - each to a whole-degree field of
 * view through the lens formula, a level dropped when its degree repeats the last. Answers [{ level, fov }], index 1 first.
 */
export function zoomLadder(origFov) {
  const factor = 2 * Math.tan(0.5 * origFov * Math.PI / 180);
  const out = [];
  let magnification = 1;
  let prev = 0;
  for (let cnt = 1; cnt <= 16; cnt++) {
    let fov = Math.round(2 * Math.atan(factor / (2 * magnification)) * 180 / Math.PI);
    if (fov < 1) fov = 1;
    if (fov !== prev) { out.push({ level: magnification, fov }); prev = fov; }
    magnification += cnt >= 10 ? 5 : 1;
  }
  return out;
}

/** UseItem (Telescope.cs:33-45): refused under water; else the view opens at the first level and the player is held. */
export function useTelescope({ submerged = false } = {}) {
  return submerged ? { opened: false, message: UNDERWATER_TEXT } : { opened: true, zoom: 1, message: null };
}

/** Update (.cs:287-320): the wheel or the keys walk the ladder one step at a time; the exit key or Escape closes it. */
export function telescopeStep(zoom, ladder, { wheel = 0, zoomIn = false, zoomOut = false, exit = false } = {}) {
  if (exit) return { open: false, zoom: 1, fov: null };
  let z = zoom;
  if ((wheel > 0 || zoomIn) && z < ladder.length) z += 1;
  if ((wheel < 0 || zoomOut) && z > 1) z -= 1;
  return { open: true, zoom: z, fov: ladder[z - 1]?.fov ?? null };
}

/** OnGUI's directions line (.cs:273-279). */
export const directionsText = (level, exitWord, inWord, outWord) =>
  `${level} X\n\nPress [${exitWord}] to exit. \n\nPress [${inWord}] to zoom In.\nPress [${outWord}] to zoom out.`;

/** CalculateTexture (.cs:118-150): the lens is a clear circle of half the shorter side on a black screen - its centre,
 *  and the radius. The texture itself is drawn by the host, not kept. */
export function lensCircle(w, h) {
  const portrait = !(w > h);
  const r = portrait ? w / 2 : h / 2;
  return { cx: w / 2, cy: h / 2, r, portrait };
}

/** Start (.cs:97-116): where the directions sit, overlay on or off. */
export function directionsRect(w, h, overlay) {
  if (overlay) {
    return w > h ? { x: (w / 2 + h / 2) + 10, y: h / 2 - 100, w: 200, h: 200 } : { x: w / 2 - 100, y: (w / 2 + h / 2) + 10, w: 200, h: 200 };
  }
  return { x: w / 2 - 100, y: h - 250, w: 200, h: 200 };
}
