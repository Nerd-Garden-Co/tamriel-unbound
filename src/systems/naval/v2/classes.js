// @ts-check
// NAVAL-V2 7.1 - CLASS ROWS from existing art only: the Northwest Fleet's galleon, a corsair dhow, a crown galley, a
// coast dhow (weights and words; no new hulls). The hulls' lore words by variant, and the Yokudan name bank for
// Sentinel's crown ships. CONVOY (owner addition): every row names a `modelId` - the existing hull art stands in until
// the owner's models land. Off: SHIP_CLASSES and shipNameOf as pinned.
import { HULL, SHIP_CLASSES, hullBuild, shipNameOf, NAME_WORDS, classById } from '../navalShips.js';
import { LATEEN_VARIANTS } from './rigs.js';
import { t } from '../../textManager.js';

export const IRON_PLATED_HULL = 1.2;
/** The hulls' existing art as model ids (navalShips.js HULL order); a new model is one more id a row names. */
export const HULL_MODELS = Object.freeze(['csa:rowboat', 'csa:largeBoat', 'world/ships/galleon', 'csa:largeGalley', 'world/ships/carrack']);
function cls(id, faction, hull, title, o) {
  const b = hullBuild(hull);
  return Object.freeze({
    id, faction, hull, get title() { return title(); },
    hullHp: Math.round(b.hullHp * o.hullHp), sailHp: Math.round(b.sailHp * o.sailHp), crew: o.crew,
    speed: o.speed, turn: o.turn, skill: o.skill, range: o.range, cargo: o.cargo, minLevel: o.minLevel,
    weight: o.weight, boarders: o.boarders, flagship: !!o.flagship, tactic: o.tactic ?? 'broadside', legend: false,
    rig: o.rig ?? null, nimble: !!o.nimble, variant: o.variant ?? 0, modelId: o.modelId ?? HULL_MODELS[hull], v2: true,
  });
}
export const V2_CLASSES = Object.freeze([
  cls('navyGalleon', 'navy', HULL.SmallShip, () => t('naval.v2.class.navyGalleon', 'Northwest Fleet Galleon'), { hullHp: IRON_PLATED_HULL, sailHp: 1, crew: 30, speed: 7.4, turn: 9, skill: 0.8, range: 100, cargo: 2, minLevel: 8, weight: 1, boarders: 16, rig: 'square' }),
  cls('pirateDhow', 'pirate', HULL.LargeBoat, () => t('naval.v2.class.pirateDhow', 'Corsair Dhow'), { hullHp: 1, sailHp: 1, crew: 9, speed: 4.9, turn: 17, skill: 0.45, range: 50, cargo: 1, minLevel: 2, weight: 3, boarders: 9, rig: 'lateen', variant: 0 }),
  cls('crownGalley', 'navy', HULL.LargeGalley, () => t('naval.v2.class.crownGalley', 'Crown Galley'), { hullHp: 1, sailHp: 1, crew: 56, speed: 6.6, turn: 9, skill: 0.7, range: 70, cargo: 2, minLevel: 6, weight: 1, boarders: 18, tactic: 'bow', rig: 'lateen' }),
  cls('merchantDhow', 'merchant', HULL.LargeBoat, () => t('naval.v2.class.merchantDhow', 'Coast Dhow'), { hullHp: 0.9, sailHp: 1, crew: 5, speed: 4.3, turn: 14, skill: 0.25, range: 60, cargo: 1, minLevel: 1, weight: 3, boarders: 5, rig: 'lateen', variant: 3 }),
]);
/** The classes the director draws from under v2 (the fifteen as pinned, then the four). */
export const shipClassesOf = (on) => (on ? Object.freeze([...SHIP_CLASSES, ...V2_CLASSES]) : SHIP_CLASSES);
export const classByIdV2 = (id, on = true) => classById(id) ?? (on ? V2_CLASSES.find((c) => c.id === id) ?? null : null);
/** navalShips.js classFor over the v2 list (off: byte for byte the pinned draw). */
export function classForV2(faction, level, r, on = true) {
  const all = shipClassesOf(on);
  const pool = all.filter((c) => c.faction === faction && c.minLevel <= Math.max(1, level | 0));
  const list = pool.length ? pool : all.filter((c) => c.faction === faction).slice(0, 1);
  const total = list.reduce((s, c) => s + c.weight, 0);
  let x = Math.max(0, Math.min(0.999999, r)) * total;
  for (const c of list) { if ((x -= c.weight) < 0) return c; }
  return list[list.length - 1] ?? null;
}
/** The hulls' lore words: the Large Boat a dhow under a lateen, a cutter under gaffs or squares. */
export function hullWord(hull, variant = 0, on = true) {
  if (!on) return null;
  switch (hull) {
    case HULL.Rowboat: return t('naval.v2.hull.rowboat', 'longboat');
    case HULL.LargeBoat: return LATEEN_VARIANTS.includes(variant | 0) ? t('naval.v2.hull.dhow', 'dhow') : t('naval.v2.hull.cutter', 'cutter');
    case HULL.SmallShip: return t('naval.v2.hull.galleon', 'galleon');
    case HULL.LargeGalley: return t('naval.v2.hull.galley', 'war galley');
    case HULL.Carrack: return t('naval.v2.hull.carrack', 'carrack');
    default: return null;
  }
}
/** The Yokudan gods, for Sentinel's crown ships ("Tava's Wing"). */
export const YOKUDAN_GODS = Object.freeze(['Tava', 'Onsi', 'Ruptga', 'Leki', 'Zeht', 'Satakal', 'Diagna', 'HoonDing', 'Morwha', "Tu'whacca"]);
export const YOKUDAN_SHARE = 0.4;
/** A Yokudan form off `r`: god + favour. */
export const yokudanName = (r) => `${YOKUDAN_GODS[Math.floor(r() * YOKUDAN_GODS.length) % YOKUDAN_GODS.length]}'s ${NAME_WORDS.favours[Math.floor(r() * NAME_WORDS.favours.length) % NAME_WORDS.favours.length]}`;
/** shipNameOf with the Yokudan form on Sentinel's crown ships (off: the pinned draw, no roll spent). */
export function shipNameOfV2(faction, r, crown = null, on = true) {
  if (on && faction === 'navy' && crown?.name === 'Sentinel' && r() < YOKUDAN_SHARE) return yokudanName(r);
  return shipNameOf(faction, r, crown);
}
