// @ts-check
// FOG OF WAR ON THE SHEET (the owner, 2026-11-23): the held map and the travel map paint fog over every map pixel this
// character has not seen (systems/explored.js); the baked cities' dots read through it. The pixel law is pure, as
// ui/wild/wildMapInk.js mapFogPixels is, so the pins and the Rust twin can hash it; the canvas and the paint sit under it.
import { LOCATION_TYPES } from '../../formats/mapsFile.js';

/** Canvas pixels a map pixel in the fog's own canvas. */
export const MAP_FOG_RES = 1;
/** The fog's tone and its body alpha; a pixel beside seen ground thins by the share of its 3x3 neighbours seen. */
export const FOG_TONE = Object.freeze([38, 32, 28]);
export const FOG_ALPHA = 0.82;
/** The city dots read through the fog: the pen, its halo, the dot's radius in paper pixels. */
export const CITY_PEN = Object.freeze({ ink: '#f1dfb8', halo: 'rgba(28,18,10,0.9)', radius: 2.6 });

/** Whether a location's dot stays on the map under the fog: a city. */
export const cityUnderFog = (summary) => summary?.locationType === LOCATION_TYPES.TownCity;

/**
 * THE PIXEL LAW: `seen` a width x height byte mask (1 seen) - RGBA at MAP_FOG_RES canvas pixels a map pixel, alpha FOG_ALPHA
 * over an unseen pixel none of whose neighbours is seen, thinning toward seen ground. Pure.
 */
export function mapFogPixels(seen, width, height, res = MAP_FOG_RES) {
  const w = width * res, h = height * res;
  const data = new Uint8ClampedArray(w * h * 4);
  const at = (x, y) => (x >= 0 && y >= 0 && x < width && y < height ? seen[y * width + x] : 0);
  for (let my = 0; my < height; my++) {
    for (let mx = 0; mx < width; mx++) {
      if (at(mx, my)) continue;
      let near = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near += at(mx + dx, my + dy);
      const a = Math.round(255 * FOG_ALPHA * (1 - near / 9));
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
