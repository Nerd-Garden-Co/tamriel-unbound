// The part of the held map's paper a word can be read on, in paper pixels. PAPER is inset from the parchment only for
// its torn edge, so the painting's burnt rim still runs inside it, the thumbs and the key panel stand over it, and a
// raided town's ring is drawn over the kept ink every frame: a name set there reads near 1:1, cut or hidden.
// PAPER_RIM: at each edge, clear of the thumbs, the deepest run of rim under which the names' ink falls short of 4.5:1,
// as a share of the paper (public/art/held-map.png: 42, 51, 40 and 40 sprite px of a 904.75 x 551.69 paper).
export const PAPER_RIM = Object.freeze({ top: 0.077, right: 0.057, bottom: 0.073, left: 0.045 });
// past a panel's box: its 2px outline drawn 2px off it (ui/map/heldMapLookStyle.js)
export const PANEL_REACH = 4;
// past a raided town's own pixel (inkMap paintRaidMark): the ring breathing out to 11 under its 2px pen, and the blades'
// tips 18 + 5 above it under theirs
export const RAID_REACH = Object.freeze({ r: 12, up: 24 });

// PALE_GROUND: the patches of the painting inside that rim where the sea names' ink falls under 4.5:1 on the bare paper
// (the thumbs' shaded edges and the rim's stains), as fractions of the paper, read off public/art/held-map.png at 80 x 48
// cells; a name stands there only when no clear place is left, and then on its halo alone.
export const PALE_GROUND = Object.freeze([
  [0.575, 0.0625, 0.0375, 0.0417], [0.9125, 0.0625, 0.025, 0.0417], [0.0375, 0.1042, 0.0125, 0.0208],
  [0.05, 0.1667, 0.025, 0.0208], [0.0375, 0.2708, 0.0125, 0.0625], [0.05, 0.3958, 0.025, 0.0417],
  [0.9375, 0.4583, 0.0125, 0.0208], [0.0375, 0.5208, 0.0625, 0.2292], [0.9, 0.5208, 0.05, 0.2083],
  [0.05, 0.7917, 0.0125, 0.0417], [0.575, 0.8958, 0.0375, 0.0417], [0.9125, 0.8958, 0.0375, 0.0417],
].map((r) => Object.freeze(r)));

export const paleGround = (w, h) => PALE_GROUND.map(([x, y, rw, rh]) => ({ x: x * w, y: y * h, w: rw * w, h: rh * h }));

export const paperSeen = (w, h, rim = PAPER_RIM) => ({
  x: w * rim.left, y: h * rim.top, w: w * (1 - rim.left - rim.right), h: h * (1 - rim.top - rim.bottom),
});

export const handBox = (r) => ({ x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0 });

export const raidBox = (x, y, reach = RAID_REACH) => ({ x: x - reach.r, y: y - reach.up, w: 2 * reach.r, h: reach.up + reach.r });

// a panel's client rectangle over the ink canvas's resting client rectangle, in paper pixels with its outline; null
// when it is not laid out or misses the paper
export function panelBox(r, ink, paperW, paperH, reach = PANEL_REACH) {
  if (!r || !ink || !(r.right > r.left) || !(r.bottom > r.top) || !(ink.width > 0) || !(ink.height > 0)) return null;
  const kx = paperW / ink.width, ky = paperH / ink.height;
  const x0 = (r.left - ink.left) * kx - reach, y0 = (r.top - ink.top) * ky - reach;
  const x1 = (r.right - ink.left) * kx + reach, y1 = (r.bottom - ink.top) * ky + reach;
  if (x1 <= 0 || y1 <= 0 || x0 >= paperW || y0 >= paperH) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
