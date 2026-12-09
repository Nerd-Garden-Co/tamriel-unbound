// @ts-check
// M2-13 (HOUSING-DESIGN.md 5.5): THE HOUSE RECORD `tuo-house v1` - what the game writes when a player builds and
// what Raven Wright's house editor writes for an operator-shipped estate: the shell, its kind, class and tier, the
// rooms with their hotspots (laid by housingRooms.js), the pieces standing on them, the placer. The tenure's own
// columns (owner, coffer, access) are HOUSE-BAY's beside it; nothing here reads a server.
import { layHotspots } from './rooms.js';
import { placerOk, tenureOk } from './rules.js';
import { tune } from './tunables.js';

export const HOUSE_FORMAT = 'tuo-house';
export const HOUSE_VERSION = 1;
export const KINDS = Object.freeze(['townhouse', 'shop', 'workshop', 'hall', 'cottage', 'homestead', 'farm', 'cabin', 'camp', 'tower', 'keep', 'cabin_ship']);
export const CLASSES = Object.freeze(['small', 'medium', 'large', 'hall', 'keep']);
export const ID_RE = /^[A-Za-z0-9_-]{1,32}$/;

/** A new record: the shell's rooms laid with their hotspots, no piece standing. */
export function newHouseRecord({ id, shell, kind, houseClass, tier = 1, tenure = 'deed', buildingType, rooms, data, seed, placedBy = 'player' }) {
  const t = Math.max(1, Math.min(tune('housing.tier.max'), Math.floor(Number(tier) || 1)));
  return {
    format: HOUSE_FORMAT, version: HOUSE_VERSION, id, shell, kind, class: houseClass, tier: t, tenure, buildingType, placed_by: placedBy,
    rooms: rooms.map((r) => ({ id: r.id, area: r.area })),
    hotspots: layHotspots({ data, buildingType, shellTier: t, rooms, seed: seed ?? id }),
    pieces: [],
  };
}
/** Whether a record is well-formed: the header, the kinds, every hotspot's room and family, every piece on a hotspot of its own. */
export function houseRecordOk(rec) {
  if (!rec || rec.format !== HOUSE_FORMAT || rec.version !== HOUSE_VERSION) return { ok: false, why: 'house-format' };
  if (typeof rec.id !== 'string' || !ID_RE.test(rec.id)) return { ok: false, why: 'house-id' };
  if (!KINDS.includes(rec.kind)) return { ok: false, why: 'house-kind' };
  if (!CLASSES.includes(rec.class)) return { ok: false, why: 'house-class' };
  if (!Number.isSafeInteger(rec.tier) || rec.tier < 1 || rec.tier > tune('housing.tier.max')) return { ok: false, why: 'house-tier' };
  if (!tenureOk(rec.tenure)) return { ok: false, why: 'house-tenure' };
  if (!placerOk(rec.placed_by)) return { ok: false, why: 'house-placer' };
  if (!Array.isArray(rec.rooms) || !Array.isArray(rec.hotspots) || !Array.isArray(rec.pieces)) return { ok: false, why: 'house-shape' };
  const rooms = new Set(rec.rooms.map((r) => r.id));
  const ids = new Set();
  for (const h of rec.hotspots) {
    if (typeof h.id !== 'string' || ids.has(h.id) || !rooms.has(h.room) || typeof h.family !== 'string' || !Array.isArray(h.anchor) || h.anchor.length !== 3) return { ok: false, why: 'house-hotspot' };
    ids.add(h.id);
  }
  const pieceIds = new Set();
  for (const p of rec.pieces) {
    if (typeof p.id !== 'string' || pieceIds.has(p.id)) return { ok: false, why: 'house-piece' };
    pieceIds.add(p.id);
    if (p.hotspot != null) {
      const h = rec.hotspots.find((x) => x.id === p.hotspot);
      if (!h || h.piece !== p.id) return { ok: false, why: 'house-piece-hotspot' };
    }
  }
  for (const h of rec.hotspots) if (h.piece != null && !pieceIds.has(h.piece)) return { ok: false, why: 'house-hotspot-piece' };
  return { ok: true, why: null };
}
/** A tier raised: the hotspots re-laid at the new tier, every standing piece kept on its hotspot (a hotspot the new
 *  set no longer holds keeps its piece as a free piece). */
export function raiseTier(rec, { tier, rooms, data, seed }) {
  const t = Math.max(rec.tier, Math.min(tune('housing.tier.max'), Math.floor(Number(tier) || rec.tier)));
  const laid = layHotspots({ data, buildingType: rec.buildingType, shellTier: t, rooms, seed: seed ?? rec.id });
  const kept = new Map(rec.hotspots.filter((h) => h.piece).map((h) => [h.id, h]));
  const hotspots = laid.map((h) => (kept.has(h.id) ? { ...h, piece: kept.get(h.id).piece } : h));
  const dropped = [...kept.keys()].filter((id) => !laid.some((h) => h.id === id));
  const pieces = rec.pieces.map((p) => (dropped.includes(p.hotspot) ? { ...p, hotspot: null } : p));
  return { ...rec, tier: t, hotspots, pieces };
}
