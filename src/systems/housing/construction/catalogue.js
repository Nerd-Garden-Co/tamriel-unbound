// @ts-check
// M2-13 (HOUSING-DESIGN.md 5.3-5.4): THE FURNITURE CATALOGUE a hotspot builds from - Rosy's Resources' 71 prefabs
// (the beds and the pack's own pieces, read off its rw-palette's `housing` block), Daggerfall's three beds, and
// DECOR-A's display fixtures (stands, hooks, shelves, cases: the Journeyman's). Every piece has a FAMILY (the hotspot
// it fits), a TIER (0 plain .. 4 the master's set) and so a `building` RANK, a RECIPE (planks and nails by size,
// cloth for a bed, stone for the mason's display pieces - every key a material the professions arc knows or names)
// and the GOLD path (the decor price by size x the piece tier's factor). Pure over the two data files handed in.
import { decorPrice } from '../../../net/decorLaw.js';
import { tune, tierRank } from './tunables.js';

export const FAMILIES = Object.freeze(['bed', 'storage', 'shelf', 'furniture', 'light', 'boxes', 'books', 'clothing', 'misc', 'arms', 'treasure', 'decor', 'display', 'rosy-small', 'rosy-medium', 'rosy-large', 'rosy-flat']);
/** The wood each piece tier is made of (5.4: the four tiers; tier 0 the plain pine of the Novice). */
export const TIER_WOODS = Object.freeze(['pine', 'oak', 'cherry', 'teak', 'mahogany']);
/** The material keys the recipes name: the planks the professions arc carries, and the three the design adds
 *  (nails at the forge, bolts of cloth at the loom, stone blocks at the mason's bench - rows proposed under Shared lines). */
export const MATERIALS = Object.freeze({ plank: (wood) => `plank:${wood}`, nails: 'nails:iron', cloth: 'cloth:bolt', stone: 'stone:block' });
const SIZE_RADIUS = Object.freeze({ small: 0.3, medium: 0.8, large: 1.6 });

/** A classic model's size band by its catalogue radius (decorSize's thresholds). */
export const sizeBand = (radius) => (radius < 0.4 ? 'small' : radius < 1.2 ? 'medium' : 'large');
/** A piece tier by its band and family: plain small 0, medium 1, large 2; a bed one up (to 3); a display fixture 2
 *  (5.3's Journeyman); an ornate piece one more; capped at 4. */
export function pieceTier({ family, size, ornate = false }) {
  let t = size === 'small' ? 0 : size === 'medium' ? 1 : 2;
  if (family === 'bed') t += 1;
  if (family === 'display') t = Math.max(t, 2);
  if (ornate) t += 1;
  // a bed tops out at the Expert's: the master's set is the large ornate pieces
  return Math.min(family === 'bed' ? 3 : 4, t);
}
/** The recipe for a piece: planks of the tier's wood and nails by size; cloth for a bed; stone for a display piece
 *  (masonry) in place of the planks. */
export function recipeOf({ family, size, tier }) {
  const wood = TIER_WOODS[Math.min(tier, TIER_WOODS.length - 1)];
  const inputs = [];
  if (family === 'display') {
    inputs.push([MATERIALS.stone, tune('housing.materials.stone.display')], [MATERIALS.nails, tune(`housing.materials.nails.${size}`)]);
    return { discipline: 'masonry', inputs };
  }
  inputs.push([MATERIALS.plank(wood), tune(`housing.materials.plank.${size}`)], [MATERIALS.nails, tune(`housing.materials.nails.${size}`)]);
  if (family === 'bed') inputs.push([MATERIALS.cloth, tune('housing.materials.cloth.bed')]);
  return { discipline: 'carpentry', inputs };
}
/** The gold path's price: the decor price by radius x the piece tier's factor. */
export const goldPriceOf = (radius, tier) => decorPrice(radius) * tune(`housing.buy.pieceMult.${tier}`);
/** A built piece's XP on the `building` track: `housing.xp.per_tier` x (tier + 1). */
export const xpOf = (tier) => tune('housing.xp.perTier') * (tier + 1);

function piece({ id, title, family, size, radius, model = null, flat = null, ornate = false, source }) {
  const tier = pieceTier({ family, size, ornate });
  return Object.freeze({
    id, title, family, size, radius, tier, rank: tierRank(tier), model, flat, source,
    recipe: Object.freeze(recipeOf({ family, size, tier })), gold: goldPriceOf(radius, tier), xp: xpOf(tier),
  });
}

/**
 * The catalogue out of the two data files: `rosysPalette` is vendor/rosys-resources/rw-palette.json, `decorIndex`
 * vendor/decor-index/decor-index.json. Rosy's beds are `bed` (ornate: the cloths), its other pieces `rosy-<size>`;
 * Daggerfall's three beds plain; DECOR-A's fixtures `display` by their model with the index's size band.
 */
export function buildCatalogue({ rosysPalette, decorIndex }) {
  const pieces = [];
  for (const bed of [41000, 41001, 41002]) pieces.push(piece({ id: `house:bed-${bed}`, title: `Bed ${bed}`, family: 'bed', size: 'medium', radius: SIZE_RADIUS.medium, model: bed, source: 'arena2/models' }));
  for (const f of rosysPalette?.fixtures ?? []) {
    const h = f.housing ?? {};
    const isBed = h.act === 'sleep';
    pieces.push(piece({
      id: `house:${f.id}`, title: f.title, family: isBed ? 'bed' : `rosy-${h.size}`, size: h.size, radius: h.radius, model: f.record.model, ornate: isBed, source: 'vendor/rosys-resources',
    }));
  }
  for (const fx of decorIndex?.fixtures ?? []) {
    const size = fx.size?.class ?? sizeBand(fx.size?.radius ?? 1);
    pieces.push(piece({ id: `house:display-${fx.model}`, title: fx.name, family: 'display', size, radius: fx.size?.radius ?? SIZE_RADIUS[size], model: fx.model, source: 'vendor/decor-index' }));
  }
  const byId = new Map(pieces.map((p) => [p.id, p]));
  return Object.freeze({ pieces: Object.freeze(pieces), byId, byFamily: (family) => pieces.filter((p) => p.family === family) });
}
/** The pieces a rank may build of a family, cheapest tier first. */
export function buildable(catalogue, family, rank) {
  return catalogue.byFamily(family).filter((p) => rank >= p.rank).sort((a, b) => a.tier - b.tier || a.gold - b.gold);
}
