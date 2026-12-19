// The world sheet's ink, set to read across the painting's stains at a glance: the province names at 4.5:1 or better
// on the darkest stain under the darkest province wash before their halo, the soft pen past 3:1 there too, the glyphs a
// third bigger with a firmer pen, and a closer zoom stepping the glyphs down where every kind is inked at once.
// The washes stay at a tenth: at a fifth the names would fall under 4.5:1 and the soft pen under 3:1 on the house
// quarter's slate. The roads wear a paper casing so they read across a wash; the hamlet's eye gives it a shape of its
// own beside the village's dot and the city's ring, where colour alone would not tell the three apart.
// Measured grounds: PROVINCE_GROUND and PROVINCE_STAIN, off public/art/held-map.png's sheet clear of the thumbs.
import { INK_RGB, PEN, rgba, lookOf, nibOf } from './inkMap.js';
import { FONT_DATA_STACK } from '../serifFonts.js';

export const PROVINCE_GROUND = Object.freeze([208, 171, 120]);
export const PROVINCE_STAIN = Object.freeze([194, 158, 106]);

export const CLEAR_INK = Object.freeze({
  regionFace: FONT_DATA_STACK, regionWeight: 500, regionSize: Object.freeze({ far: 15, mid: 18 }),
  regionInk: PEN.name, regionHalo: 1.9, placeRegions: true,
  soft: rgba(INK_RGB, 0.74), coastPen: 1.6,
  roadPen: Object.freeze({ far: 1.2, mid: 1.8, near: 1.8 }), roadCase: 2.4,
  glyph: Object.freeze({ far: 1.35, mid: 1.35, near: 1.15 }), glyphPen: 1.8, haloPen: 1.9, hamletEye: 1.2,
  wash: 0.10,
});

export const worldNib = (band) => nibOf(lookOf(CLEAR_INK), band);
