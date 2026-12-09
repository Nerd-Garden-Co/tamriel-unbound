// @ts-check
// CARTOGRAPHY (the owner, 2026-11-23): "Maps that allow fast travel to places should be ones made by players with the
// cartographer skill/profession and have map making kit when traveling kits at different lvls allow for larger maps to
// be made. map recording should be toggable but on by default when using map making kits." A Cartographer carrying a
// kit RECORDS the pixels they walk while the toggle is on; the kit used FINISHES the recording into a map item, bounded
// by the kit's area; any character READING the map reveals its pixels (systems/explored.js) and may travel into them.
// The recording and the toggle are the character's (the save carries both); the map item rides the pack.
import { registerCustomTemplates, setItemFields, mintCondition } from './item/itemTemplates.js';
import { addItem } from './inventory.js';
import { revealPixels, MAP_W, MAP_H } from './explored.js';
import { t } from './textManager.js';

export const CARTOGRAPHY_TUNABLES = Object.freeze({
  'cartography.kit.1.area': 400,     // map pixels a level-1 kit's map may cover
  'cartography.kit.2.area': 1600,
  'cartography.kit.3.area': 6400,
  'cartography.map.consumed': true,  // a map read is spent
});
export const KIT_LEVELS = 3;
export const kitArea = (level) => CARTOGRAPHY_TUNABLES[`cartography.kit.${level}.area`] ?? 0;

/** The profession's row, the professions table's shape (net/professionLaw.js PROFESSIONS) - declared here and not in
 *  that table, which the service mirrors and the tests pin as ten; a character's rank is read off the professions book
 *  where the service carries the track, else off the entity's own `cartographerRank`. */
export const CARTOGRAPHER_PROFESSION = Object.freeze({ id: 'cartography', name: 'Cartography', kind: 'gathering' });
export function cartographerRank(entity, book = null) {
  const track = book?.track?.(CARTOGRAPHER_PROFESSION.id);
  if (track && track.rank > 0) return track.rank | 0;   // the book answers a rank-0 row for a track the service has not grown
  return Number.isFinite(entity?.cartographerRank) ? entity.cartographerRank | 0 : 0;
}
export const isCartographer = (entity, book = null) => cartographerRank(entity, book) >= 1;

/** The kits' templates (levels 1..3) and the finished map's, the port's own, after the treasure chart's 1342. */
export const KIT_TEMPLATE_BASE = 1350;
export const KIT_TEMPLATES = Object.freeze([1350, 1351, 1352]);
export const CHARTED_MAP_TEMPLATE = 1355;
export const CARTOGRAPHY_GROUP = 'UselessItems2';
const row = (index, name, basePrice, weight) => Object.freeze({
  index, name, baseWeight: weight, hitPoints: 1, capacityOrTarget: 0, basePrice, enchantmentPoints: 0, rarity: 9, variants: 0,
  drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false, isOneHanded: false, isIngredient: false,
  worldTextureArchive: 209, worldTextureRecord: 8, playerTextureArchive: 0, playerTextureRecord: 0, stackable: false,
});
export const KIT_ROWS = Object.freeze([row(1350, 'Map-Making Kit I', 300, 1), row(1351, 'Map-Making Kit II', 900, 1.5), row(1352, 'Map-Making Kit III', 2500, 2)]);
export const CHARTED_MAP_ROW = row(CHARTED_MAP_TEMPLATE, 'Charted Map', 50, 0.25);
registerCustomTemplates([...KIT_ROWS, CHARTED_MAP_ROW]);

export const kitLevelOf = (item) => (item?.group === CARTOGRAPHY_GROUP ? KIT_TEMPLATES.indexOf(item.templateIndex) + 1 : 0);
export const isKit = (item) => kitLevelOf(item) >= 1;
export const isChartedMap = (item) => item?.group === CARTOGRAPHY_GROUP && item?.templateIndex === CHARTED_MAP_TEMPLATE && Array.isArray(item.chart?.pixels);
/** The best kit carried, or null. */
export function kitCarried(items) {
  let best = null;
  for (const it of items ?? []) if (isKit(it) && (!best || kitLevelOf(it) > kitLevelOf(best))) best = it;
  return best;
}
export const mintKit = (level) => mintCondition(setItemFields({ group: CARTOGRAPHY_GROUP, templateIndex: KIT_TEMPLATES[Math.max(1, Math.min(KIT_LEVELS, level | 0)) - 1], material: 0, flags: 0, variant: 0, stackCount: 1 }));
/** A map of `pixels` (store keys), drawn at kit `level` in `region`. */
export const mintChartedMap = (pixels, { level = 1, region = -1 } = {}) => mintCondition(setItemFields({
  group: CARTOGRAPHY_GROUP, templateIndex: CHARTED_MAP_TEMPLATE, material: 0, flags: 0, variant: 0, stackCount: 1,
  chart: { level: level | 0, region: region | 0, pixels: [...new Set(pixels)].sort((a, b) => a - b) },
}));
/** The wire's and the save's check of a map's payload (item/itemFields.js). */
export const validChart = (c) => !!c && typeof c === 'object' && !Array.isArray(c) && Number.isInteger(c.level) && Number.isInteger(c.region)
  && Array.isArray(c.pixels) && c.pixels.length <= kitArea(KIT_LEVELS) && c.pixels.every((k) => Number.isInteger(k) && k >= 0 && k < MAP_W * MAP_H);

// ── THE RECORDING ──────────────────────────────────────────────────────────────────────────────────────────────────
let _recorded = new Set();
/** The toggle: the character's own, on unless they turned it off. */
export const recordingOn = (entity) => entity?.cartographyRecording !== false;
export function setRecording(entity, on) { if (entity && typeof entity === 'object') entity.cartographyRecording = on !== false; }
/** Whether a walk records now: a Cartographer, a kit carried, the toggle on. */
export const recordsNow = (entity, book = null) => recordingOn(entity) && !!kitCarried(entity?.items) && isCartographer(entity, book);
/** Pixels walked (the lift's keys) folded into the recording. Answers how many were new. */
export function recordPixels(keys) {
  let n = 0;
  for (const k of keys ?? []) if (Number.isInteger(k) && !_recorded.has(k)) { _recorded.add(k); n += 1; }
  return n;
}
export const recordedCount = () => _recorded.size;
export const recordedKeys = () => [..._recorded].sort((a, b) => a - b);
export function snapshotCartography() { return { recorded: recordedKeys() }; }
export function restoreCartography(snap) {
  _recorded = new Set(Array.isArray(snap?.recorded) ? snap.recorded.filter((k) => Number.isInteger(k) && k >= 0 && k < MAP_W * MAP_H) : []);
}
export function _resetCartographyForTests() { _recorded = new Set(); }

/** THE KIT USED: the recording becomes a map, if there is one and the kit's area holds it; over the area the kit refuses
 *  with a word (nothing trimmed - the recording stays for a bigger kit). Answers `{ ok, text, map? }`. */
export function finishMap(entity, kit, { region = -1 } = {}) {
  const level = kitLevelOf(kit);
  if (!level) return { ok: false, text: CARTOGRAPHY_TEXT.notKit() };
  if (!isCartographer(entity)) return { ok: false, text: CARTOGRAPHY_TEXT.notCartographer() };
  if (_recorded.size === 0) return { ok: false, text: CARTOGRAPHY_TEXT.nothing() };
  const area = kitArea(level);
  if (_recorded.size > area) return { ok: false, text: CARTOGRAPHY_TEXT.tooLarge(_recorded.size, area) };
  const map = mintChartedMap([..._recorded], { level, region });
  _recorded = new Set();
  if (Array.isArray(entity?.items)) addItem(entity.items, map);
  return { ok: true, text: CARTOGRAPHY_TEXT.finished(map.chart.pixels.length), map };
}

/** A MAP READ: its pixels revealed to this character (travel may land in them); spent when the tunable says so.
 *  Answers `{ ok, text, revealed }`. */
export function readChartedMap(map, collection, { consumed = CARTOGRAPHY_TUNABLES['cartography.map.consumed'] } = {}) {
  if (!isChartedMap(map)) return { ok: false, text: CARTOGRAPHY_TEXT.notMap(), revealed: 0 };
  const revealed = revealPixels(map.chart.pixels);
  if (consumed && Array.isArray(collection)) { const i = collection.indexOf(map); if (i >= 0) collection.splice(i, 1); }
  return { ok: true, text: revealed ? CARTOGRAPHY_TEXT.read(revealed) : CARTOGRAPHY_TEXT.known(), revealed };
}

export const CARTOGRAPHY_TEXT = Object.freeze({
  notKit: () => t('cartography.notKit', 'That is no map-making kit.'),
  notCartographer: () => t('cartography.notCartographer', 'Only a Cartographer can finish a map.'),
  nothing: () => t('cartography.nothing', 'Nothing charted yet.'),
  tooLarge: (n, area) => t('cartography.tooLarge', 'Too large: {n} pixels charted, this kit holds {area}.', { n, area }),
  finished: (n) => t('cartography.finished', 'You finish a map of {n} pixels.', { n }),
  notMap: () => t('cartography.notMap', 'That is no charted map.'),
  read: (n) => t('cartography.read', 'You study the map: {n} pixels revealed.', { n }),
  known: () => t('cartography.known', 'You already knew everything this map shows.'),
  recordingOn: () => t('cartography.recordingOn', 'Map recording on.'),
  recordingOff: () => t('cartography.recordingOff', 'Map recording off.'),
  recording: (n, on) => t('cartography.recording', 'Map recording {on, select, on {on} other {off}}: {n} pixels charted', { n, on: on ? 'on' : 'off' }),
});
