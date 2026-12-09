// @ts-check
// ER-5: the course DATA rows on the Daggerfall map today - every point a real location's map pixel (MAPS.BSA, the
// pixel = 819.2 m), the lengths what the pixels give (the design's atlas figures ride as `nominal_km`), the tier what
// the length lands. Rows past the Bay (the design's atlas courses and sea legs) are held behind `nirn-isles`
// (ENDURANCE-PLAN default 10) with no points until the atlas lands. The same `tuo-course v1` shape a Raven Wright file
// carries: `placed_by: 'builtin'` here, `'rw'` there, one law reading both.
import { COURSE_FORMAT, COURSE_VERSION, pointAlong, legKms } from './courseSchema.js';

/** @param {number} x @param {number} y @param {string} kind @param {Record<string, any>} [more] */
const pt = (x, y, kind, more = {}) => ({ x, y, kind, ...more });

/** Gates laid at distances along a through-point line: each at the km named, the line's points kept. @param {any[]} points @param {{ km: number, hold_min: number, name?: string }[]} gates */
export function insertGates(points, gates) {
  const out = [points[0]];
  const legs = legKms(points);
  let i = 1, before = 0;
  for (const g of [...gates].sort((a, b) => a.km - b.km)) {
    while (i < points.length && before + legs[i - 1] < g.km) { out.push(points[i]); before += legs[i - 1]; i++; }
    const p = pointAlong(points, g.km);
    out.push(pt(p.x, p.y, 'gate', { hold_min: g.hold_min, name: g.name ?? `gate ${g.km} km` }));
  }
  while (i < points.length) { out.push(points[i]); i++; }
  return out;
}

const row = (id, name, tier, format_kind, permadeath, points, more = {}) => Object.freeze({ format: COURSE_FORMAT, version: COURSE_VERSION, id, name, placed_by: 'builtin', frame: 'daggerfall', tier, format_kind, permadeath, points, ...more });
const atlas = (id, name, tier, format_kind, nominal_km, more = {}) => Object.freeze({ format: COURSE_FORMAT, version: COURSE_VERSION, id, name, placed_by: 'builtin', frame: 'atlas', tier, format_kind, permadeath: tier === 'grand', points: [], held: 'nirn-isles', nominal_km, ...more });

/** The Bay's courses: Daggerfall, Wayrest, Betony, Glenumbra, the Alik'r, the Bjoulsae basin, the Dragontail. */
export const BUILTIN_COURSES = Object.freeze([
  row('daggerfall-circuit', 'Daggerfall City Circuit', 'street', 'endurance', false,
    [pt(207, 213, 'start', { name: 'Daggerfall', ground: 'road', terrain: 'road' }), pt(207.6, 213, 'through'), pt(207.6, 213.6, 'through'), pt(207, 213.6, 'through'), pt(207, 213, 'finish', { name: 'Daggerfall' })], { nominal_km: 2 }),
  row('bay-mile', 'The Bay Mile at Wayrest', 'street', 'match', false,
    [pt(859, 244, 'start', { name: 'Wayrest', ground: 'turf' }), pt(860.95, 244, 'finish', { name: 'the post' })], { nominal_km: 1.6 }),
  row('betony-ring', 'Betony Ring', 'ld', 'endurance', false,
    [pt(119, 263, 'start', { name: 'Whitefort', ground: 'turf', heat_c: 16 }), pt(126, 256, 'through'), pt(133, 263, 'through'), pt(126, 270, 'through'), pt(119, 263, 'finish', { name: 'Whitefort' })], { nominal_km: 30 }),
  row('wayrest-downs', 'Wayrest Downs', 'ld', 'endurance', false,
    [pt(859, 244, 'start', { name: 'Wayrest', ground: 'turf', heat_c: 18 }), pt(878, 246, 'through', { name: 'Tamway Field', water: true }), pt(860, 245, 'through', { name: 'Merwark Hollow' }), pt(859, 244, 'finish', { name: 'Wayrest' })], { nominal_km: 40 }),
  row('glenumbra-moors', 'Glenumbra Moors 80', 'classic', 'endurance', false,
    [pt(137, 83, 'start', { name: 'Glenumbra', ground: 'turf', terrain: 'mud', heat_c: 14 }), pt(130, 77, 'through', { name: 'Upmont' }), pt(90, 78, 'gate', { name: 'Grimley', hold_min: 40, water: true, ground: 'turf', terrain: 'mud', heat_c: 15 }), pt(102, 82, 'gate', { name: 'Stoktower', hold_min: 0, ground: 'turf', heat_c: 16 }), pt(132, 88, 'through', { name: 'Westbeth', water: true }), pt(137, 83, 'finish', { name: 'Glenumbra' })], { nominal_km: 80 }),
  row('alikr-edge', "Alik'r Edge", 'classic', 'endurance', false,
    [pt(530, 417, 'start', { name: 'Rhogila', ground: 'sand', terrain: 'sand', heat_c: 30 }), pt(528, 445, 'through', { name: 'Ramoaweyn', water: true }), pt(554, 429, 'gate', { name: 'Javenia', hold_min: 40, water: true, ground: 'sand', terrain: 'sand', heat_c: 34 }), pt(562, 421, 'gate', { name: 'Ceriburea', hold_min: 0, water: true, ground: 'rock', terrain: 'rock', heat_c: 33 }), pt(530, 417, 'finish', { name: 'Rhogila' })], { nominal_km: 100, desert: true }),
  row('bjoulsae-hundred', 'Bjoulsae Hundred', 'hundred', 'endurance', false,
    insertGates([pt(836, 171, 'start', { name: 'the Bjoulsae ford at Uptower', ground: 'turf', heat_c: 18 }), pt(807, 187, 'through', { name: 'Menevia', water: true }), pt(797, 205, 'through', { name: 'Charenfort' }), pt(832, 214, 'through', { name: 'Tunwall Borough', water: true }), pt(841, 220, 'through', { name: 'Easttale' }), pt(846, 243, 'through', { name: 'Penwall Derry', water: true }), pt(854, 236, 'through', { name: 'Chestertower' }), pt(875, 226, 'through', { name: 'Longgate', water: true }), pt(878, 246, 'through', { name: 'Tamway Field' }), pt(859, 244, 'finish', { name: 'Wayrest' })],
      [{ km: 40, hold_min: 40, name: 'the river flats' }, { km: 75, hold_min: 50, name: 'the hills' }, { km: 105, hold_min: 40, name: 'the moor' }, { km: 135, hold_min: 50, name: 'the river crossings' }]), { nominal_km: 160 }),
  row('dragontail-hundred', 'Dragontail Hundred', 'hundred', 'endurance', false,
    [pt(610, 315, 'start', { name: 'Bubogureg', ground: 'rock', terrain: 'rock', heat_c: 22, grade_deg: 4 }), pt(597, 285, 'gate', { name: 'Madla', hold_min: 40, water: true, ground: 'scree', terrain: 'scree', heat_c: 18, grade_deg: 6 }), pt(625, 299, 'gate', { name: 'Bubilliga', hold_min: 50, water: true, ground: 'rock', terrain: 'rock', heat_c: 24, grade_deg: 3 }), pt(655, 335, 'gate', { name: 'Ramyryzar', hold_min: 40, water: true, ground: 'scree', terrain: 'scree', heat_c: 26, grade_deg: 5 }), pt(625, 361, 'gate', { name: 'Mesettuara', hold_min: 50, water: true, ground: 'rock', terrain: 'rock', heat_c: 23, grade_deg: 2 }), pt(610, 315, 'finish', { name: 'Bubogureg' })], { nominal_km: 160 }),
  row('bay-road', 'The Bay Road', 'staged', 'staged', false,
    [pt(207, 213, 'start', { name: 'Daggerfall', ground: 'road', terrain: 'road', heat_c: 18 }), pt(285, 213, 'through', { name: 'Ripmore', water: true }), pt(303, 201, 'through', { name: 'Charening' }), pt(412, 125, 'through', { name: 'Ipstale', water: true }), pt(507, 138, 'through', { name: 'Eastcastle' }), pt(707, 112, 'through', { name: 'Alcaire', water: true }), pt(807, 187, 'through', { name: 'Menevia', water: true }), pt(859, 244, 'finish', { name: 'Wayrest' })], { nominal_km: 250 }),
  row('alikr-road', "The Alik'r Road", 'staged', 'staged', false,
    [pt(397, 343, 'start', { name: 'Sentinel', ground: 'sand', terrain: 'sand', heat_c: 32 }), pt(550, 316, 'through', { name: 'Tigonus', water: true }), pt(704, 337, 'through', { name: 'Kozanset', water: true }), pt(737, 289, 'finish', { name: 'Lainlyn' })], { nominal_km: 300, desert: true }),
]);

/** The design's courses past the Bay: data rows with no points, held behind `nirn-isles` until the atlas lands. */
export const ATLAS_COURSES = Object.freeze([
  atlas('riften-lakeshore', 'Riften Lakeshore 40', 'ld', 'endurance', 40),
  atlas('whiterun-tundra', 'Whiterun Tundra 80', 'classic', 'endurance', 80),
  atlas('grazelands-hundred', 'Grazelands Hundred', 'hundred', 'endurance', 160),
  atlas('reach-hundred', 'The Reach Hundred', 'hundred', 'endurance', 160),
  atlas('sentinel-hegathe', 'Sentinel to Hegathe', 'staged', 'staged', 300, { desert: true }),
  atlas('skyrims-spine', "Skyrim's Spine", 'staged', 'staged', 720),
  atlas('topal-run', 'The Topal Run', 'staged', 'staged', 900),
  atlas('imperial-post', 'The Imperial Post', 'grand', 'staged', 1040, { spokes: ['Solitude', 'Mournhold', 'Helstrom', 'Torval', 'Elden Root'] }),
  atlas('emperors-road', "The Emperor's Road", 'grand', 'staged', 1650),
  atlas('the-continent', 'The Continent', 'grand', 'staged', 3020),
  atlas('bay-mouth', 'The Bay Mouth', 'staged', 'ride-and-sail', 150, { sea_legs: [{ from: 'Daggerfall quay', to: 'Sentinel', km: 150, ship: 'cutter' }] }),
  atlas('inner-sea-circuit', 'The Inner Sea Circuit', 'staged', 'ride-and-sail', 310, { sea_legs: [{ from: 'Vivec', to: 'Mournhold', km: 310, ship: 'barge' }] }),
  atlas('abecean-crossing', 'The Abecean Crossing', 'staged', 'ride-and-sail', 650, { sea_legs: [{ from: 'Skywatch', to: 'Anvil', km: 650, ship: 'cutter' }] }),
  atlas('alinor-passage', 'The Alinor Passage', 'grand', 'ride-and-sail', 1190, { sea_legs: [{ from: 'Daggerfall', to: 'Alinor', km: 1190, ship: 'barge' }] }),
  atlas('three-crowns', 'The Three Crowns', 'grand', 'ride-and-sail', 1680, { sea_legs: [{ from: 'the boarding port', to: 'Alinor', km: 800, ship: 'cutter' }] }),
  atlas('systres-hop', 'The Systres Hop', 'staged', 'ride-and-sail', 250, { sea_legs: [{ from: 'High Isle', to: 'Galen', km: 40, ship: 'ferry' }, { from: 'Galen', to: 'Amenos', km: 60, ship: 'ferry' }, { from: 'Amenos', to: "Y'ffelon", km: 50, ship: 'ferry' }] }),
  atlas('frost-run', 'The Frost Run', 'staged', 'ride-and-sail', 300, { sea_legs: [{ from: 'Windhelm', to: 'Solstheim', km: 200, ship: 'cutter' }] }),
  atlas('great-race', 'The Great Race', 'grand', 'great-race', 3020),
]);

export const ALL_COURSES = Object.freeze([...BUILTIN_COURSES, ...ATLAS_COURSES]);
/** @param {string} id */
export const courseById = (id) => ALL_COURSES.find((c) => c.id === id) ?? null;
