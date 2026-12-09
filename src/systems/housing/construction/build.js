// @ts-check
// M2-13 (HOUSING-DESIGN.md 5.2-5.5): THE BUILD LOOP - RuneScape's: a hotspot shows the family's pieces the rank
// allows; building spends the recipe's materials out of the bag (or the gold path) and stands the piece at the
// hotspot's anchor as a decor piece with `hotspot` and `tier`; removing gives the materials' half back (the decor
// refund rule). The API HOUSE-BAY calls: `houseBuild` and `houseRemove`, each a pure verdict over the house record,
// the catalogue, the bag and the tenure's own verdict - nothing here moves gold or writes a save.
import { decorRefund } from '../../../net/decorLaw.js';
import { buildModeOk, placerOk } from './rules.js';
import { tune } from './tunables.js';

/** What the bag must hold for a recipe: every input's count; `bag` is `{ key: units }`. */
export function materialsShort(recipe, bag) {
  const short = [];
  for (const [key, n] of recipe.inputs) if ((bag?.[key] ?? 0) < n) short.push([key, n - (bag?.[key] ?? 0)]);
  return short;
}
/** The materials a removal gives back: `housing.remove.refund_pct` of each input, rounded down. */
export const refundOf = (recipe) => recipe.inputs.map(([key, n]) => [key, Math.floor((n * tune('housing.remove.refundPct')) / 100)]).filter(([, n]) => n > 0);

/**
 * May this piece be built on this hotspot, and what it costs. `pay` is `materials` (the bag) or `gold` (the price);
 * `verdict` the tenure's `{ ok, why }` (HOUSE-BAY's houseBuildOk / MARCH-1's plotBuildOk); `rank` the character's
 * `building` rank; `guests` the people inside. A Raven Wright record pays nothing and needs no rank.
 * @param {{ house?: any, hotspotId?: string, piece?: any, rank?: number, bag?: Record<string, number>, gold?: number, pay?: string, verdict?: { ok: boolean, why?: string|null }|null, guests?: number, placedBy?: string }} [ask]
 */
export function houseBuildOk({ house, hotspotId, piece, rank = 0, bag = {}, gold = 0, pay = 'materials', verdict = null, guests = 0, placedBy = 'player' } = {}) {
  const mode = buildModeOk({ verdict, guests, placedBy });
  if (!mode.ok) return { ok: false, why: mode.why };
  const hotspot = house?.hotspots?.find((h) => h.id === hotspotId) ?? null;
  if (!hotspot) return { ok: false, why: 'housing-no-hotspot' };
  if (hotspot.piece) return { ok: false, why: 'housing-hotspot-taken' };
  if (!piece) return { ok: false, why: 'housing-no-piece' };
  if (piece.family !== hotspot.family) return { ok: false, why: 'housing-family' };
  if (placedBy === 'rw') return { ok: true, why: null, cost: { materials: [], gold: 0 }, xp: 0 };
  if (rank < piece.rank) return { ok: false, why: 'housing-rank' };
  if (pay === 'gold') {
    if (gold < piece.gold) return { ok: false, why: 'housing-gold' };
    return { ok: true, why: null, cost: { materials: [], gold: piece.gold }, xp: 0 };
  }
  const short = materialsShort(piece.recipe, bag);
  if (short.length) return { ok: false, why: 'housing-materials', short };
  return { ok: true, why: null, cost: { materials: piece.recipe.inputs.map(([k, n]) => [k, n]), gold: 0 }, xp: piece.xp };
}
/** The decor piece a build stands: the catalogue piece at the hotspot's anchor, the decor record's own shape plus
 *  `hotspot` and `tier` (the server rows carry both); a gold-path piece records what it was paid. */
export function builtPiece({ id, hotspot, piece, paid = 0, placedBy = 'player', yaw = 0 }) {
  return {
    id, ...(piece.model != null ? { model: piece.model, flat: null } : { model: null, flat: piece.flat }),
    pos: [...hotspot.anchor], rot: [yaw, 0, 0], scale: 1, light: null, storage: piece.family === 'storage', paid,
    hotspot: hotspot.id, tier: piece.tier, pieceId: piece.id, placed_by: placedBy,
  };
}
/** The build: the verdict, and when it holds the house with the piece standing and the bag's spend. */
export function houseBuild(ask) {
  const ok = houseBuildOk(ask);
  if (!ok.ok) return { ...ok, house: ask.house };
  const hotspot = ask.house.hotspots.find((h) => h.id === ask.hotspotId);
  const piece = builtPiece({ id: ask.pieceRecordId ?? `${hotspot.id}#${ask.piece.id}`, hotspot, piece: ask.piece, paid: ok.cost.gold, placedBy: ask.placedBy ?? 'player', yaw: ask.yaw ?? 0 });
  const hotspots = ask.house.hotspots.map((h) => (h.id === hotspot.id ? { ...h, piece: piece.id } : h));
  return { ok: true, why: null, cost: ok.cost, xp: ok.xp, piece, house: { ...ask.house, hotspots, pieces: [...(ask.house.pieces ?? []), piece] } };
}
/** May a built piece come down: the tenure's verdict, the piece standing on a hotspot of this house.
 * @param {{ house?: any, pieceId?: string, verdict?: { ok: boolean, why?: string|null }|null, guests?: number, placedBy?: string, catalogue?: any }} [ask] */
export function houseRemoveOk({ house, pieceId, verdict = null, guests = 0, placedBy = 'player', catalogue = null } = {}) {
  const mode = buildModeOk({ verdict, guests, placedBy });
  if (!mode.ok) return { ok: false, why: mode.why };
  const piece = house?.pieces?.find((p) => p.id === pieceId) ?? null;
  if (!piece) return { ok: false, why: 'housing-no-piece' };
  if (!piece.hotspot) return { ok: false, why: 'housing-free-piece' };
  const cat = catalogue?.byId?.get(piece.pieceId) ?? null;
  const refund = piece.paid > 0 ? { materials: [], gold: decorRefund(piece.paid) } : { materials: cat ? refundOf(cat.recipe) : [], gold: 0 };
  return { ok: true, why: null, refund };
}
/** The removal: the verdict, and when it holds the house with the hotspot free again and what comes back. */
export function houseRemove(ask) {
  const ok = houseRemoveOk(ask);
  if (!ok.ok) return { ...ok, house: ask.house };
  const piece = ask.house.pieces.find((p) => p.id === ask.pieceId);
  return {
    ok: true, why: null, refund: ok.refund,
    house: { ...ask.house, hotspots: ask.house.hotspots.map((h) => (h.id === piece.hotspot ? { ...h, piece: null } : h)), pieces: ask.house.pieces.filter((p) => p.id !== ask.pieceId) },
  };
}
export const placedByOk = placerOk;
