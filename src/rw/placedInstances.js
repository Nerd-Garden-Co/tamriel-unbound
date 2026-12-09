// Hand-placed mod-asset instances from a handcrafted dungeon file (`RwInstances`, written by Raven Wright's Dungeon tab).
// Each becomes the record shape a pack's law takes beside its own procedural placer, so one law serves both placers.
// The law tells the two apart only by `placed_by: 'rw'` on the record.
// `pos` is in dungeon units (the block's cell x 2048 plus the object's classic position); `at` is scene metres, (x, -y, z) / 40.

export const RW_INSTANCES_KEY = 'RwInstances';
export const RW_INSTANCES_FORMAT = 'tuo-rw-instances';
export const RW_INSTANCES_VERSION = 1;
export const PLACED_BY_RW = 'rw';
/** The palette kinds (docs/rw-palette.md in the tool) and the panel group each sits under. */
export const KIND_GROUPS = Object.freeze({
  trap: 'trap', fixture: 'fixture', 'static-quad': 'fixture', light: 'fixture', flat: 'fixture', 'click-sound-model': 'fixture',
  'texture-set': 'texture set', decal: 'decal', 'decal-mask': 'decal', 'sound-emitter': 'emitter', ambient: 'emitter',
  foe: 'foe', 'foe-override': 'foe', kit: 'kit', img: 'kit', location: 'kit', building: 'kit',
});
export const ATTACHES = Object.freeze(['floor', 'wall', 'ceiling', 'ledge', 'door', 'chest', 'point', 'room', 'dungeon', 'screen']);
/** rdbLayout's scale: DF units to metres. */
export const DUNGEON_UNIT = 1 / 40;
const UID_RE = /^rw-[0-9a-f]{8}$/;
const PACK_RE = /^[a-z0-9][a-z0-9-]*$/;
const ID_RE = /^[a-z0-9][a-z0-9-]*\.[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const num3 = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x));

/** The dungeon key a host asks by: the location's region and name (`<regionIndex>:<name>`), from the file's JSON
 *  (`RegionIndex` / `Name`) or the port's DFLocation (`regionIndex` / `name`). */
export function dungeonKeyOf(loc) {
  if (!loc) return '';
  const region = loc.RegionIndex ?? loc.regionIndex ?? 0;
  const name = loc.Name ?? loc.name ?? '';
  return `${Number(region)}:${String(name)}`;
}

/** One file record -> the normalised instance (frozen), or null when the record is not one (said once per bad record
 *  through `onProblem`). The record's keys are kept beside the normalised ones so a law can read what its lane put there. */
export function normalizeInstance(r, onProblem = null) {
  const bad = (why) => { if (onProblem) onProblem(why, r); return null; };
  if (!r || typeof r !== 'object') return bad('not an object');
  if (r.placed_by !== PLACED_BY_RW) return bad(`placed_by ${JSON.stringify(r.placed_by)} is not "rw"`);
  if (typeof r.uid !== 'string' || !UID_RE.test(r.uid)) return bad('uid must be rw-<8 hex>');
  if (typeof r.pack !== 'string' || !PACK_RE.test(r.pack)) return bad(`${r.uid}: pack must be a vendor folder name`);
  if (typeof r.id !== 'string' || !ID_RE.test(r.id)) return bad(`${r.uid}: id must be a palette entry id`);
  if (!(r.kind in KIND_GROUPS)) return bad(`${r.uid}: kind ${JSON.stringify(r.kind)} is not a palette kind`);
  if (!num3(r.pos)) return bad(`${r.uid}: pos must be [x, y, z]`);
  const rot = r.rot ?? 0;
  if (typeof rot !== 'number' || !Number.isFinite(rot)) return bad(`${r.uid}: rot must be degrees`);
  const attach = r.attach ?? 'point';
  if (!ATTACHES.includes(attach)) return bad(`${r.uid}: attach ${JSON.stringify(attach)} unknown`);
  const settings = r.settings ?? {};
  if (typeof settings !== 'object' || Array.isArray(settings)) return bad(`${r.uid}: settings must be an object`);
  const block = typeof r.block === 'string' ? r.block.toUpperCase() : '';
  return Object.freeze({
    ...r, uid: r.uid, pack: r.pack, id: r.id, kind: r.kind, group: KIND_GROUPS[r.kind], block: block && !block.endsWith('.RDB') ? `${block}.RDB` : block,
    pos: Object.freeze([...r.pos]), at: Object.freeze([r.pos[0] * DUNGEON_UNIT, -r.pos[1] * DUNGEON_UNIT, r.pos[2] * DUNGEON_UNIT]),
    rot, attach, settings: Object.freeze({ ...settings }), placed_by: PLACED_BY_RW,
  });
}

/** The instances of a location JSON (the file as the world-data door read it): every well-formed record, in file
 *  order; a bad envelope or record is reported through `onProblem` and skipped, never a throw (one bad mod file must
 *  not take the dungeon down - the door's own departure, AUDIT-RR2 G3). Duplicate uids keep the first. */
export function readPlacedInstances(json, onProblem = null) {
  const ri = json && typeof json === 'object' ? json[RW_INSTANCES_KEY] : null;
  if (ri == null) return Object.freeze([]);
  if (typeof ri !== 'object' || Array.isArray(ri)) { if (onProblem) onProblem(`${RW_INSTANCES_KEY} must be an object`, ri); return Object.freeze([]); }
  if (ri.format !== RW_INSTANCES_FORMAT || ri.version !== RW_INSTANCES_VERSION) { if (onProblem) onProblem(`${RW_INSTANCES_KEY} is not ${RW_INSTANCES_FORMAT} v${RW_INSTANCES_VERSION}`, ri); return Object.freeze([]); }
  if (!Array.isArray(ri.instances)) { if (onProblem) onProblem(`${RW_INSTANCES_KEY}.instances must be a list`, ri); return Object.freeze([]); }
  const out = [];
  const seen = new Set();
  for (const r of ri.instances) {
    const n = normalizeInstance(r, onProblem);
    if (!n) continue;
    if (seen.has(n.uid)) { if (onProblem) onProblem(`${n.uid}: duplicate uid (the first stands)`, r); continue; }
    seen.add(n.uid);
    out.push(n);
  }
  return Object.freeze(out);
}

const registry = new Map();
/** The world-data door registers a dungeon's instances when it reads the location file (one line per door arm). */
export function registerPlacedInstances(dungeonKey, json, onProblem = (why) => console.warn(`[rw] ${dungeonKey}: ${why}`)) {
  const list = readPlacedInstances(json, onProblem);
  if (list.length) registry.set(String(dungeonKey), list); else registry.delete(String(dungeonKey));
  return list;
}
export const unregisterPlacedInstances = (dungeonKey) => registry.delete(String(dungeonKey));
export const registeredDungeons = () => [...registry.keys()];
/** Every instance of a dungeon, or those of one kind (a palette kind or a panel group), frozen; empty when none. */
export function placedInstancesFor(kind, dungeonKey) {
  const all = registry.get(String(dungeonKey)) ?? Object.freeze([]);
  if (kind == null || kind === '' || kind === '*') return all;
  return Object.freeze(all.filter((r) => r.kind === kind || r.group === kind));
}
/** The instances a pack's law takes, in a dungeon (`block` narrows to one RDB block). */
export function placedInstancesOfPack(pack, dungeonKey, block = null) {
  const b = block ? String(block).toUpperCase().replace(/(\.RDB)?$/, '.RDB') : null;
  return Object.freeze(placedInstancesFor(null, dungeonKey).filter((r) => r.pack === pack && (b == null || r.block === b)));
}
/** The one whole-dungeon record of a pack (attach `dungeon`: Dungeon Variety's set), null when none. */
export const placedDungeonRecord = (pack, dungeonKey) => placedInstancesFor(null, dungeonKey).find((r) => r.pack === pack && r.attach === 'dungeon') ?? null;
/** The vendor packs a dungeon draws on. */
export const referencedPacks = (dungeonKey) => [...new Set(placedInstancesFor(null, dungeonKey).map((r) => r.pack))].sort();
export function _resetPlacedInstancesForTests() { registry.clear(); }

/** The key the pack's `record` shape names its entry by (the palettes' `record`: kit / emitter / piano / flat / foe). */
export const LAW_KEYS = Object.freeze({ 'sound-emitter': 'emitter', 'click-sound-model': 'piano', flat: 'flat', foe: 'foe', 'foe-override': 'foe', 'decal-mask': 'foe' });
/** The record a pack's law reads: `{ placed_by: 'rw', <law key>: id, at, yaw, settings }`, the law key from the palette's `record`. */
export function asLawRecord(inst) {
  if (!inst) return null;
  const key = LAW_KEYS[inst.kind] ?? 'kit';
  const value = key === 'foe' ? (inst.settings.foe ?? inst.id) : inst.id;
  return Object.freeze({ ...inst.settings, placed_by: PLACED_BY_RW, uid: inst.uid, pack: inst.pack, id: inst.uid, kind: inst.kind, [key]: value, kit: inst.id, at: inst.at, yaw: inst.rot, attach: inst.attach, block: inst.block, settings: inst.settings });
}
/** The law records of a pack in a dungeon - what a host's one-liner hands the law. */
export const lawRecordsFor = (pack, dungeonKey, block = null) => Object.freeze(placedInstancesOfPack(pack, dungeonKey, block).map(asLawRecord));
