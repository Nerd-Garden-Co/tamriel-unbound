// The world sheet's province washes. Each province is laid in one of the town sheet's four classic quarter hues, read
// from townQuarters.js so a changed classic colour moves the washes with it, and the four are dealt over the provinces'
// shared borders so no two neighbours share one. A wash carries no meaning of its own (the dashed border is the
// boundary, the name says which province), so it is laid faint enough that every name and line over it keeps its
// contrast; the strength is the look's, never this file's.
import { QUARTERS, CLASSIC_ARGB, argbChannels } from '../town/townQuarters.js';

export const WASH_HUES = Object.freeze(QUARTERS.map((q) => {
  const { r, g, b } = argbChannels(CLASSIC_ARGB[q]);
  return Object.freeze([r, g, b]);
}));

// a map whose borders allow no four-colouring (a province split round another) still gets a wash: past this many
// tries the dealing settles for the fewest neighbours sharing a hue
export const COLOUR_TRIES = 200000;

export function provinceNeighbours({ width, height, land, regionAt, regionCount }) {
  const adj = Array.from({ length: regionCount }, () => new Set());
  const at = (x, y) => (land(x, y) ? regionAt(x, y) : -1);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const r = at(x, y);
      if (r < 0) continue;
      for (const q of [x + 1 < width ? at(x + 1, y) : -1, y + 1 < height ? at(x, y + 1) : -1]) {
        if (q >= 0 && q !== r && q < regionCount && r < regionCount) { adj[r].add(q); adj[q].add(r); }
      }
    }
  }
  return adj;
}

export function dealHues(adj, hues = WASH_HUES.length, tries = COLOUR_TRIES) {
  const n = adj.length;
  const colour = new Int8Array(n).fill(-1);
  const sat = (v) => new Set([...adj[v]].map((u) => colour[u]).filter((c) => c >= 0)).size;
  const next = () => {
    let best = -1, bs = -1, bd = -1;
    for (let v = 0; v < n; v++) {
      if (colour[v] >= 0) continue;
      const s = sat(v), d = adj[v].size;
      if (s > bs || (s === bs && d > bd)) { best = v; bs = s; bd = d; }
    }
    return best;
  };
  let left = tries;
  const solve = () => {
    const v = next();
    if (v < 0) return true;
    if (--left < 0) return false;
    for (let c = 0; c < hues; c++) {
      if ([...adj[v]].some((u) => colour[u] === c)) continue;
      colour[v] = c;
      if (solve()) return true;
    }
    colour[v] = -1;
    return false;
  };
  if (solve()) return colour;
  colour.fill(-1);
  for (let v = next(); v >= 0; v = next()) {
    const clash = Array.from({ length: hues }, (_, c) => [...adj[v]].filter((u) => colour[u] === c).length);
    colour[v] = clash.indexOf(Math.min(...clash));
  }
  return colour;
}

export function washPixels({ width, height, land, regionAt }, colour, hues = WASH_HUES) {
  const px = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!land(x, y)) continue;
      const r = regionAt(x, y);
      const c = r >= 0 && r < colour.length ? colour[r] : -1;
      if (c < 0) continue;
      const i = (y * width + x) * 4;
      px[i] = hues[c][0]; px[i + 1] = hues[c][1]; px[i + 2] = hues[c][2]; px[i + 3] = 255;
    }
  }
  return px;
}

const washes = new WeakMap();

export function provinceWash(model, doc = globalThis.document) {
  if (washes.has(model)) return washes.get(model);
  let canvas = null;
  if (model?.land && model.regionAt && model.regionCount > 0 && doc?.createElement) {
    const c = doc.createElement('canvas');
    c.width = model.width;
    c.height = model.height;
    const g = c.getContext?.('2d');
    const img = g?.createImageData?.(model.width, model.height);
    if (img?.data) {
      img.data.set(washPixels(model, dealHues(provinceNeighbours(model))));
      g.putImageData(img, 0, 0);
      canvas = c;
    }
  }
  washes.set(model, canvas);
  return canvas;
}

export function paintProvinceWash(ctx, model, view, { dpr = 1, alpha = 0, doc = globalThis.document } = {}) {
  const wash = alpha > 0 ? provinceWash(model, doc) : null;
  if (!wash) return false;
  const k = dpr * view.scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.setTransform(k, 0, 0, k, -view.ox * k, -view.oy * k);
  ctx.drawImage(wash, 0, 0);
  ctx.restore();
  return true;
}
