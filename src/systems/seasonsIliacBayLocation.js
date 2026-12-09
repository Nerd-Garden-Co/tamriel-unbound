// SEASONS OF THE ILIAC BAY 1.2 (RosyTheRascal) - the LOCATION half SeasonHelper 1.2 adds, ported 1:1 off the IL
// (vendor/seasons-iliac-bay/il/Seasons_of_the_Iliac_Bay.il.txt). 1.1 subscribed five events and re-skinned the
// streamed terrain's nature batches through MaterialReader's cache (systems/seasonsIliacBay.js). 1.2 subscribes a
// sixth, StreamingWorld.OnUpdateLocationGameObject, and two frames after a location stands:
//
//   HandleLocationUpdated  - every DaggerfallBillboardBatch under the location whose archive the mod has ever
//                            managed, or that the current season manages, is REMAPPED (RemapBatchToCustomTextures)
//                            to its own atlas: the prefix's textures by record MINUS the prefix's excluded records
//                            (ExcludedRecordsByPrefix), and for every record the batch places that has no seasonal
//                            texture a crop of the vanilla atlas; every item re-added at (w, h) * 3.5f with a zero
//                            scale at its own position. A season with no prefix for the archive (Summer, or an
//                            unmanaged archive) remaps nothing.
//   ProcessReplacementBillboardsInStreamingBlocks - then, under the streaming target, every transform named
//                            "DaggerfallBlock" has its children walked: a child whose name carries "TEXTURE.301" and
//                            matches `TEXTURE\.(\d+),\s*Index=(\d+)` is a block's own flat of the crop archive
//                            (DFU names a standalone billboard so): in Winter it is re-materialised as 511_22 (the
//                            snowed stubble), lowered 0.85 and aligned to the terrain under it with the sprite's own
//                            transparent bottom margin compensated; in any other season it is re-set to its own
//                            archive and record (a mesh renderer, filter and billboard added where missing, disabled
//                            renderers and colliders enabled). A child with children is hidden and each child takes
//                            the treatment instead.
//
// STILL UNREACHABLE IN 1.2 (no caller, as in 1.1): ProcessPendingTerrainRemaps and GuardAndRemapTerrainBatch (the
// 3.1x terrain remap with GetOrganicTerrainOffset's position jitter and Hash01), ReplaceBillboardArchiveForTerrain,
// GetTerrainTextureArchive, LoadTexturesFromFiles; the fields cachedStreamingWorld and TerrainPositionJitterFraction
// are never read. Recorded so a later version that wires them is a known delta.
//
// The hosts that lay a location's flats (scenes/exterior.js, scenes/pixelBuild.js over world/rmbFlats.js) ask the
// laws here; nothing in this file touches the scene.

import { SEASONS } from './gameDate.js';
import { scaledBillboardSize } from '../world/rmbFlats.js';
import { archivePrefix, managedArchivesForSeason, parseRecordFromFilename } from './seasonsIliacBay.js';

/** RemapBatchToCustomTextures: `size * 3.5f` (CustomInfo.size), a float32 literal. The terrain atlas path is 3.1f. */
export const LOCATION_BILLBOARD_SCALE = Math.fround(3.5);
/** RemapBatchToCustomTextures: a record whose size the remap never learned draws as (128, 128) * 3.5f. */
export const DEFAULT_RECORD_SIZE = 128;
/** ApplyBillboardToTargetObject: every TEXTURE.301 flat of a streaming block becomes this in Winter. */
export const WINTER_BLOCK_FLAT = Object.freeze({ archive: 511, record: 22 });
/** FinalizeProcessedBillboard: `pos.y -= 0.85f` before the terrain alignment (Winter only). */
export const WINTER_LOWER_Y = Math.fround(0.85);
/** AlignBillboardToTerrain: the ray from 100 above the flat, 200 down; the flattened forward must keep this much. */
export const ALIGN_RAY_UP = 100;
export const ALIGN_RAY_LENGTH = 200;
export const ALIGN_FORWARD_MIN_SQR = Math.fround(0.001);
/** ProcessDaggerfallBlockBillboards: the name test, then BillboardNameRegex (RegexOptions.Compiled). */
export const BLOCK_FLAT_ARCHIVE_TEXT = 'TEXTURE.301';
export const BILLBOARD_NAME_REGEX = /TEXTURE\.(\d+),\s*Index=(\d+)/;

/**
 * SeasonHelper.ExcludedRecordsByPrefix (the static constructor): a Dictionary<string, HashSet<int>> keyed
 * OrdinalIgnoreCase - the records a prefix keeps VANILLA in a location's batches. I and J (TempF, TempS) have no
 * entry; neither do the records past 31 that four folders ship (A32, B32, C32, G32 are excluded; no classic nature
 * archive has a record 32, so the entry is moot and kept).
 */
export const EXCLUDED_RECORDS_BY_PREFIX = Object.freeze({
  A: Object.freeze([2, 5, 6, 7, 12, 13, 18, 32]),
  B: Object.freeze([0, 2, 5, 6, 7, 12, 13, 18, 32]),
  C: Object.freeze([0, 4, 5, 6, 7, 12, 13, 18, 32]),
  D: Object.freeze([2, 4, 5, 7, 18, 26]),
  E: Object.freeze([2, 4, 5, 7, 19, 29]),
  F: Object.freeze([2, 4, 5, 7, 10, 17, 18, 28]),
  G: Object.freeze([4, 5, 7, 11, 15, 18, 19, 29, 32]),
  H: Object.freeze([2, 4, 5, 7, 15, 18, 19, 29]),
  K: Object.freeze([5, 6, 9, 28]),
});

/** GetExcludedRecordsForPrefix: the set, or an empty one for null, empty and unknown prefixes (case-blind). */
export function excludedRecordsForPrefix(prefix) {
  if (!prefix) return new Set();
  const key = Object.keys(EXCLUDED_RECORDS_BY_PREFIX).find((k) => k.toLowerCase() === String(prefix).toLowerCase());
  return new Set(key ? EXCLUDED_RECORDS_BY_PREFIX[key] : []);
}

/**
 * HandleLocationUpdated's batch filter: a batch is remapped when its archive is one the mod has ever managed
 * (vanillaAtlasByArchive) OR one the current season manages, and the season has a prefix for it. `manages` is
 * SeasonHelper.manages. Answers the prefix, or null for a batch left alone.
 */
export function locationBatchPrefix(manages, season, archive) {
  if (!(archive > 0)) return null;
  if (!manages(archive) && !managedArchivesForSeason(season).includes(archive)) return null;
  return archivePrefix(season, archive) || null;
}

/**
 * RemapBatchToCustomTextures' record map over already-loaded textures: `textures` the prefix's files (name, width,
 * height, and whatever image the caller keeps), `excluded` the prefix's set, `usedRecords` the records the batch
 * places, `vanillaRecordCount` the vanilla atlas's record count. A texture whose record parses and is not excluded
 * is the record's seasonal picture (a later file with the same number overwrites an earlier one, as the dictionary's
 * indexer does); every used record in 0..count-1 with no seasonal picture takes a crop of the vanilla atlas. Answers
 * `null` where the mod gives up (nothing to pack); else a Map record -> { seasonal: true, texture } |
 * { seasonal: false }, in the order the mod packs them (seasonal in file order, then the used records in the
 * batch's order).
 */
export function locationRecordMap({ textures, excluded, usedRecords, vanillaRecordCount }, prefix) {
  const map = new Map();
  for (const t of textures ?? []) {
    const rec = parseRecordFromFilename(t.name, prefix);
    if (rec < 0 || excluded.has(rec)) continue;
    map.set(rec, { seasonal: true, texture: t });
  }
  const seen = new Set();
  for (const r of usedRecords ?? []) {
    if (seen.has(r)) continue;
    seen.add(r);
    if (map.has(r) || r < 0 || r >= vanillaRecordCount) continue;
    map.set(r, { seasonal: false });
  }
  return map.size ? map : null;
}

/**
 * The size an item of a remapped location batch draws at: (width, height) * 3.5f with a zero scale through the same
 * GetScaledBillboardSize every flat takes; a record whose size is unknown is (128, 128).
 */
export function locationBillboardSize(width = DEFAULT_RECORD_SIZE, height = DEFAULT_RECORD_SIZE) {
  return scaledBillboardSize(
    { width: Math.fround(width * LOCATION_BILLBOARD_SCALE), height: Math.fround(height * LOCATION_BILLBOARD_SCALE) },
    { width: 0, height: 0 },
  );
}

/**
 * ProcessDaggerfallBlockBillboards' name read: the name must contain "TEXTURE.301" and match the regex; the two
 * groups are Int32.Parse'd. Null for any other name.
 */
export function parseBlockFlatName(name) {
  const s = String(name ?? '');
  if (!s.includes(BLOCK_FLAT_ARCHIVE_TEXT)) return null;
  const m = BILLBOARD_NAME_REGEX.exec(s);
  if (!m) return null;
  const archive = Number(m[1]);
  const record = Number(m[2]);
  if (archive > 2147483647 || record > 2147483647) return null;   // Int32.Parse overflows and the mod's walk dies on it; a name that long is nobody's
  return { archive, record };
}

/** ApplyBillboardToTargetObject: what a block's flat is re-materialised as - 511_22 in Winter, itself otherwise. */
export function blockFlatReplacement(season, archive, record) {
  return season === SEASONS.Winter ? { ...WINTER_BLOCK_FLAT } : { archive, record };
}

/** FinalizeProcessedBillboard (Winter): the flat is lowered 0.85 before it is aligned. */
export function winterLoweredPosition(position) {
  return { x: position.x, y: Math.fround(position.y - WINTER_LOWER_Y), z: position.z };
}

/**
 * GetSpriteBottomOffsetFromAtlas: over the atlas's pixels (bottom row first, as Texture2D.GetPixels32 hands them),
 * the record's rect in UV (Unity's Rect, origin bottom-left) rounded to pixels; the lowest row inside the rect with
 * any alpha above 0, as a fraction of the rect's height, times the flat's height. 0 where the rect is empty, the
 * record out of range, or no row is drawn.
 * @param {{ width: number, height: number, data: Uint8Array | Uint8ClampedArray }} atlas RGBA, bottom row first
 * @param {{ x: number, y: number, width: number, height: number }} rect UV fractions
 */
export function spriteBottomOffset(atlas, rect, sizeY) {
  if (!atlas || !rect) return 0;
  if (!(rect.width > 0) || !(rect.height > 0)) return 0;
  const w = atlas.width;
  const h = atlas.height;
  const x0 = Math.round(rect.x * w);
  const y0 = Math.round(rect.y * h);
  const rw = Math.round(rect.width * w);
  const rh = Math.round(rect.height * h);
  let firstRow = -1;
  for (let row = 0; row < rh && firstRow < 0; row++) {
    for (let col = 0; col < rw; col++) {
      const px = x0 + col;
      const py = y0 + row;
      if (px < 0 || px >= w || py < 0 || py >= h) continue;
      if (atlas.data[(py * w + px) * 4 + 3] > 0) { firstRow = row; break; }
    }
  }
  if (firstRow < 0) return 0;
  return Math.fround(Math.fround(firstRow / rh) * sizeY);
}

/** AlignBillboardToTerrain's fallback offset: the material's mainTextureScale.y strictly between 0 and 1 means the
 *  sprite fills that much of its quad, so (1 - y) * height is its margin. */
export function textureScaleBottomOffset(mainTextureScaleY, sizeY) {
  if (!(mainTextureScaleY > 0) || !(mainTextureScaleY < 1)) return 0;
  return Math.fround(Math.fround(1 - mainTextureScaleY) * sizeY);
}

/**
 * AlignBillboardToTerrain, past the raycast: `hit` the point and normal the ray from 100 above the flat found within
 * 200 down (null: nothing changes); `size` the flat's drawn { w, h }; the flat's centre goes to the hit point raised by half its height less the
 * bottom offset, and it turns to look along its own forward flattened to the ground with the hit normal as up -
 * unless the flattened forward is shorter than sqrt(0.001). Answers the new position and the look inputs
 * (`forward`, `up`) or null for a miss.
 */
export function alignToTerrain({ position, forward }, hit, size, bottomOffset) {
  if (!hit) return null;
  const y = Math.fround(hit.point.y + Math.fround(Math.fround(size.h / 2) - bottomOffset));
  const out = { position: { x: hit.point.x, y, z: hit.point.z }, forward: null, up: null };
  const fx = forward.x;
  const fz = forward.z;
  const len = Math.sqrt(fx * fx + fz * fz);
  const flat = len > 0 ? { x: fx / len, y: 0, z: fz / len } : { x: 0, y: 0, z: 0 };
  if (flat.x * flat.x + flat.z * flat.z <= ALIGN_FORWARD_MIN_SQR) return out;
  out.forward = flat;
  out.up = { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z };
  return out;
}

/** The ray AlignBillboardToTerrain casts: from 100 above the flat, straight down, 200 long. */
export function alignRay(position) {
  return { origin: { x: position.x, y: position.y + ALIGN_RAY_UP, z: position.z }, direction: { x: 0, y: -1, z: 0 }, length: ALIGN_RAY_LENGTH };
}

/**
 * The location laws over a SeasonHelper: `lookup(archive, record)` answers what RemapBatchToCustomTextures would
 * draw for one record of a location batch under the installed season - `{ seasonal: true, texture, size }` for a
 * record with a seasonal picture that is not excluded, `{ seasonal: false, size }` for one the mod keeps vanilla
 * (the size is the vanilla record's own (w, h) * 3.5f, which the caller supplies), and null for a batch the mod
 * leaves alone (no prefix for the archive in this season, or an archive it never managed and the season does
 * not). The prefix's textures are loaded once per prefix through the helper.
 */
export function createLocationSeasons(helper) {
  const prefixTextures = new Map();   // prefix -> Promise<textures[]>
  const loadPrefix = (prefix) => {
    if (!prefixTextures.has(prefix)) prefixTextures.set(prefix, Promise.resolve(helper.deps.load(prefix)).then((t) => t ?? []));
    return prefixTextures.get(prefix);
  };
  return {
    prefixFor: (archive) => locationBatchPrefix((a) => helper.manages(a), helper.installedSeason, archive),
    async lookup(archive, record, vanillaSize = null) {
      const prefix = locationBatchPrefix((a) => helper.manages(a), helper.installedSeason, archive);
      if (!prefix) return null;
      const textures = await loadPrefix(prefix);
      const map = locationRecordMap({ textures, excluded: excludedRecordsForPrefix(prefix), usedRecords: [record], vanillaRecordCount: vanillaSize ? record + 1 : 0 }, prefix);
      const hit = map?.get(record) ?? null;
      if (hit?.seasonal) return { seasonal: true, texture: hit.texture, size: locationBillboardSize(hit.texture.width, hit.texture.height), prefix };
      if (!vanillaSize) return { seasonal: false, texture: null, size: locationBillboardSize(), prefix };
      return { seasonal: false, texture: null, size: locationBillboardSize(vanillaSize.width, vanillaSize.height), prefix };
    },
    /** The cache is the helper's: a new install reads the prefixes again. */
    reset: () => prefixTextures.clear(),
  };
}
