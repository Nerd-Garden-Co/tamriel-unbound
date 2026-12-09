// @ts-check
// FOG OF WAR (the owner, 2026-11-23): what this character has seen of the map. Two sets of map pixels, one character's
// own: VISITED (walked, on foot or at a location) and REVEALED (read off a map a cartographer made - systems/cartography.js).
// A module-level store, as systems/discovery.js and lampPoles.js keep theirs; the save carries it, the account service
// unions it (net/exploredBook.js). Pure: no DOM, no host.
import { MAX_MAP_PIXEL_X, MAX_MAP_PIXEL_Y } from '../formats/mapsTables.js';
import { t } from './textManager.js';

export const MAP_W = MAX_MAP_PIXEL_X;
export const MAP_H = MAX_MAP_PIXEL_Y;

/** The fog's numbers, each named. */
export const EXPLORED_TUNABLES = Object.freeze({
  'explored.lift.radius': 2,   // map pixels lifted round the walker
  'explored.bonus.pct': 5,     // damage to monsters inside a fully explored region
});

const _key = (x, y) => y * MAP_W + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
/** A pixel's key in the store, or -1 off the map. */
export const pixelKey = (x, y) => (inMap(x, y) ? _key(x, y) : -1);
/** A key's pixel. */
export const keyPixel = (k) => ({ x: k % MAP_W, y: Math.floor(k / MAP_W) });

let _visited = new Set();
let _revealed = new Set();
let _gen = 0;
let _hereFull = false;

/** Moves on every change and every restore - the painters' cache key. */
export const exploredGeneration = () => _gen;
export const isVisited = (x, y) => _visited.has(_key(x, y));
export const isRevealed = (x, y) => _revealed.has(_key(x, y));
/** Seen: walked or read off a map. The travel gate's one question. */
export const isSeen = (x, y) => inMap(x, y) && (_visited.has(_key(x, y)) || _revealed.has(_key(x, y)));
export const exploredCounts = () => ({ visited: _visited.size, revealed: _revealed.size });

/** The pixels within `radius` of (x, y) on the map (Euclidean, the centre included), as keys. */
export function liftDisk(x, y, radius = EXPLORED_TUNABLES['explored.lift.radius']) {
  const out = [];
  const r = Math.max(0, radius | 0);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const px = x + dx, py = y + dy;
      if (inMap(px, py)) out.push(_key(px, py));
    }
  }
  return out;
}

/** The walker stands at (x, y): the disk round them is visited. Answers the keys newly seen. */
export function visitPixel(x, y, radius = EXPLORED_TUNABLES['explored.lift.radius']) {
  const added = [];
  for (const k of liftDisk(x, y, radius)) if (!_visited.has(k)) { _visited.add(k); added.push(k); }
  if (added.length) _gen += 1;
  return added;
}

/** Pixels read off a map: unioned into the revealed set. Answers how many were new. */
export function revealPixels(keys) {
  let n = 0;
  for (const k of keys ?? []) {
    if (!Number.isInteger(k) || k < 0 || k >= MAP_W * MAP_H || _revealed.has(k)) continue;
    _revealed.add(k); n += 1;
  }
  if (n) _gen += 1;
  return n;
}

/** A sorted copy of each set - the save's field and the service's word, one shape. */
export function snapshotExplored() {
  return { visited: [..._visited].sort((a, b) => a - b), revealed: [..._revealed].sort((a, b) => a - b) };
}
const cleanKeys = (list) => (Array.isArray(list) ? list.filter((k) => Number.isInteger(k) && k >= 0 && k < MAP_W * MAP_H) : []);
/** A load replaces the store; a save from before carries no field and restores an empty one. */
export function restoreExplored(snap) {
  _visited = new Set(cleanKeys(snap?.visited));
  _revealed = new Set(cleanKeys(snap?.revealed));
  _gen += 1;
}
/** The service's copy folded in (idempotent: a key already held changes nothing). Answers how many were new. */
export function unionExplored(snap) {
  let n = 0;
  for (const k of cleanKeys(snap?.visited)) if (!_visited.has(k)) { _visited.add(k); n += 1; }
  for (const k of cleanKeys(snap?.revealed)) if (!_revealed.has(k)) { _revealed.add(k); n += 1; }
  if (n) _gen += 1;
  return n;
}
export function _resetExploredForTests() { _visited = new Set(); _revealed = new Set(); _gen += 1; _hereFull = false; }

/** The seen pixels as a width x height byte mask (1 seen) - the painters read it. */
export function seenMask(width = MAP_W, height = MAP_H) {
  const m = new Uint8Array(width * height);
  const mark = (k) => { const p = keyPixel(k); if (p.x < width && p.y < height) m[p.y * width + p.x] = 1; };
  for (const k of _visited) mark(k);
  for (const k of _revealed) mark(k);
  return m;
}

/** A region's progress over its locations' pixels: how many are seen of the region's count. Pure over `seen`. */
export function regionProgressOf(locationPixels, seen = isSeen) {
  const total = locationPixels?.length ?? 0;
  let n = 0;
  for (const p of locationPixels ?? []) if (seen(p.x, p.y)) n += 1;
  return { seen: n, total, ratio: total ? n / total : 0, full: total > 0 && n === total };
}

/** THE TRAVEL GATE: a fast journey, a teleport, a Recall, a party's journey or a set-out lands only where this character
 *  has been or read of. A city visible under the fog is not seen. Answers `{ ok }`, said with one word when refused. */
export function exploredJourney(to, seen = isSeen) {
  if (!to || !Number.isFinite(to.x) || !Number.isFinite(to.y)) return { ok: true };
  if (seen(Math.floor(to.x), Math.floor(to.y))) return { ok: true };
  return { ok: false, text: EXPLORED_TEXT.refuse() };
}

/** The host's word on where the character stands: inside a fully explored region or not. */
export function setExploredHere(full) { _hereFull = full === true; }
export const exploredHere = () => _hereFull;
/** The region bonus on a blow of the character's at a monster: +pct while they stand in a region fully explored. */
export function exploredDamage(damage, full = _hereFull, pct = EXPLORED_TUNABLES['explored.bonus.pct']) {
  if (!full || !(damage > 0)) return damage;
  return Math.round(damage * (1 + pct / 100));
}

export const EXPLORED_TEXT = Object.freeze({
  refuse: () => t('explored.refuse', 'Unexplored.'),
  progress: (seen, total) => t('explored.progress', 'explored {seen} of {total}', { seen, total }),
  bonus: (pct) => t('explored.bonus', 'fully explored: +{pct}% damage to monsters', { pct }),
  chip: () => t('explored.chip', 'Explored'),
  status: (region, seen, total) => t('explored.status', '{region}: {seen} of {total} places explored', { region, seen, total }),
});
