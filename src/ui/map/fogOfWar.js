// @ts-check
// FOG OF WAR ON THE SHEET (the owner, 2026-11-23): the held map and the travel map paint fog over every map pixel this
// character has not seen (systems/explored.js); the baked cities' dots read through it. The pixel law is pure, as
// ui/wild/wildMapInk.js mapFogPixels is, so the pins and the Rust twin can hash it; the canvas and the paint sit under it.
import { LOCATION_TYPES } from '../../formats/mapsFile.js';

/** Canvas pixels a map pixel in the fog's own canvas. */
export const MAP_FOG_RES = 1;
/** The fog's tone and its body alpha; unseen ground thins toward seen ground over FOG_FEATHER map pixels. */
export const FOG_TONE = Object.freeze([62, 48, 33]);
export const FOG_ALPHA = 0.64;
export const FOG_FEATHER = 9;
/** The city dots read through the fog: the pen, its halo, the dot's radius in paper pixels. */
export const CITY_PEN = Object.freeze({ ink: '#f1dfb8', halo: 'rgba(28,18,10,0.9)', radius: 2.6 });

/** Whether a location's dot stays on the map under the fog: a city. */
export const cityUnderFog = (summary) => summary?.locationType === LOCATION_TYPES.TownCity;

/**
 * THE PIXEL LAW: `seen` a width x height byte mask (1 seen) - RGBA at MAP_FOG_RES canvas pixels a map pixel, alpha FOG_ALPHA
 * over an unseen pixel with no seen ground within FOG_FEATHER, easing out to none at the seen edge. Pure.
 */
export function mapFogPixels(seen, width, height, res = MAP_FOG_RES) {
  const w = width * res, h = height * res, R = FOG_FEATHER, sw = width + 1;
  const data = new Uint8ClampedArray(w * h * 4);
  const sum = new Int32Array(sw * (height + 1));   // summed-area table of the seen mask
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) { row += seen[y * width + x] ? 1 : 0; sum[(y + 1) * sw + x + 1] = sum[y * sw + x + 1] + row; }
  }
  for (let my = 0; my < height; my++) {
    const y0 = Math.max(0, my - R), y1 = Math.min(height, my + R + 1);
    for (let mx = 0; mx < width; mx++) {
      if (seen[my * width + mx]) continue;
      const x0 = Math.max(0, mx - R), x1 = Math.min(width, mx + R + 1);
      const near = sum[y1 * sw + x1] - sum[y0 * sw + x1] - sum[y1 * sw + x0] + sum[y0 * sw + x0];
      const a = fogAlphaFor(near);
      if (!a) continue;
      for (let py = 0; py < res; py++) {
        for (let px = 0; px < res; px++) {
          const o = (((my * res + py) * w) + mx * res + px) * 4;
          data[o] = FOG_TONE[0]; data[o + 1] = FOG_TONE[1]; data[o + 2] = FOG_TONE[2]; data[o + 3] = a;
        }
      }
    }
  }
  return { data, w, h };
}

/** Whether map pixel (x, y) is seen ground on the host's `{ mask }` - true with no fog to hide it. */
export const seenOnMask = (ex, x, y, width) => !ex?.mask || ex.mask[Math.trunc(y) * width + Math.trunc(x)] === 1;

/** The fog alpha (0-255) for `near` seen pixels in the (2R+1)^2 window round an unseen one. */
export function fogAlphaFor(near) {
  const R = FOG_FEATHER, k = 1 - Math.min(1, near / ((2 * R + 1) * (2 * R + 1) * 0.5));
  return Math.round(255 * FOG_ALPHA * k * k * (3 - 2 * k));   // smoothstep: no ridge where the feather meets the body
}

/**
 * The fog alpha of a page of map pixels from a `seen(x, y)` reader: `out[y * w + x]` for the page at (x0, y0), the feather
 * reading the seen ground just beyond the page's own edge too. Pure; a seen pixel is 0.
 */
export function fogAlphaPage(seen, x0, y0, w, h) {
  const R = FOG_FEATHER, sw = w + 2 * R + 1, sh = h + 2 * R + 1;
  const sum = new Int32Array(sw * sh);
  for (let y = 0; y < sh - 1; y++) {
    let row = 0;
    for (let x = 0; x < sw - 1; x++) { row += seen(x0 - R + x, y0 - R + y) ? 1 : 0; sum[(y + 1) * sw + x + 1] = sum[y * sw + x + 1] + row; }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (seen(x0 + x, y0 + y)) continue;
    const ax = x, ay = y, bx = x + 2 * R + 1, by = y + 2 * R + 1;
    out[y * w + x] = fogAlphaFor(sum[by * sw + bx] - sum[ay * sw + bx] - sum[by * sw + ax] + sum[ay * sw + ax]);
  }
  return out;
}

/** FNV-1a over the alpha channel, hex - the fixture's hash of a painted mask. */
export function fogMaskHash(px) {
  let h = 0x811c9dc5;
  for (let i = 3; i < px.data.length; i += 4) { h ^= px.data[i]; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

let _ink = null;   // { gen, canvas, w, h }
/** The fog as a canvas, rebuilt when the store's generation moves (null without a document). */
export function fogInk(seen, width, height, gen, doc = globalThis.document) {
  if (!seen || !doc?.createElement) return null;
  if (_ink && _ink.gen === gen && _ink.mapW === width && _ink.mapH === height) return _ink;
  const px = mapFogPixels(seen, width, height);
  const canvas = doc.createElement('canvas');
  canvas.width = px.w; canvas.height = px.h;
  const c = canvas.getContext('2d');
  if (c) c.putImageData(new ImageData(px.data, px.w, px.h), 0, 0);
  _ink = { gen, canvas, mapW: width, mapH: height };
  return _ink;
}
export function _resetFogInkForTests() { _ink = null; }

const paper = (view, x, y) => [(x - view.ox) * view.scale, (y - view.oy) * view.scale];

/** THE FOG ON THE SHEET, over the marks, then the cities' dots over it. `cities` `[{ x, y }]` map pixels. */
export function paintFog(ctx, view, ink, { paperW, paperH, cities = [] }) {
  if (!ink?.canvas || !view) return;
  const [ax, ay] = paper(view, 0, 0);
  const bw = ink.mapW * view.scale, bh = ink.mapH * view.scale;
  if (ax > paperW || ay > paperH || ax + bw < 0 || ay + bh < 0) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(ink.canvas, ax, ay, bw, bh);
  for (const c of cities) {
    const [x, y] = paper(view, c.x + 0.5, c.y + 0.5);
    if (x < -8 || y < -8 || x > paperW + 8 || y > paperH + 8) continue;
    ctx.beginPath(); ctx.arc(x, y, CITY_PEN.radius + 1.4, 0, Math.PI * 2); ctx.fillStyle = CITY_PEN.halo; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, CITY_PEN.radius, 0, Math.PI * 2); ctx.fillStyle = CITY_PEN.ink; ctx.fill();
  }
  ctx.restore();
}
