// @ts-check
// M2-7 (Come Sail Away 2.1.3): A HAND-PLACED HULL OR PROP. Raven Wright's Dungeon tab places the entries
// of vendor/come-sail-away/rw-palette.json into a location file as RwInstances (src/rw/placedInstances.js reads them
// into `{ uid, pack, id, kind, at, yaw, settings, placed_by: 'rw' }`); this law turns the ones of this pack into the
// records the sailing pool stands: which vendored prefab (a hull number out of Models/prefabs.json, else a key of
// Models/extras/prefabs.json), where, how turned, with what settings. ONE LAW, TWO PLACERS is the mod's own SpawnBoat
// for the prefab - a placed hull is DRESSING: the pool stands it as it stands a boat's model, but the runtime never
// takes it for a Boat (no save row, no helm, no pack, no deed). A record the palette does not name, or one the pack
// does not own, is said once and skipped, never thrown on. Pure over the palette and the instances.

/** The pack name the instances carry. */
export const CSA_PACK = 'come-sail-away';

/** The palette's entries by id. */
export function paletteIndex(palette) {
  const out = new Map();
  for (const [key, list] of Object.entries(palette ?? {})) {
    if (!Array.isArray(list)) continue;
    for (const e of list) if (e && typeof e === 'object' && typeof e.id === 'string') out.set(e.id, { ...e, list: key });
  }
  return out;
}

/** A setting checked against the entry's schema: in range, one of the choices, of the type; else the default. */
export function settingValue(schema, key, given) {
  const s = schema?.[key];
  if (s == null) return undefined;
  const def = typeof s === 'object' && s !== null && 'default' in s ? s.default : s;
  if (given === undefined) return def;
  if (typeof s !== 'object' || s === null) return typeof given === typeof s ? given : def;
  switch (s.type) {
    case 'bool': return typeof given === 'boolean' ? given : def;
    case 'int': { if (typeof given !== 'number' || !Number.isInteger(given)) return def; if (s.min != null && given < s.min) return def; if (s.max != null && given > s.max) return def; return given; }
    case 'float': { if (typeof given !== 'number' || !Number.isFinite(given)) return def; if (s.min != null && given < s.min) return def; if (s.max != null && given > s.max) return def; return given; }
    case 'enum': return Array.isArray(s.choices) && s.choices.includes(given) ? given : def;
    default: return given;
  }
}

/**
 * The pool's records for this pack's instances: `{ uid, id, prefab, kind, at, yaw, settings }` each, in the instances'
 * order; `skipped` says which were not (an unknown id, another pack's, a bad pose).
 * @param {any[]} instances what placedInstancesFor('fixture' | 'light' | 'flat', key) answers, or every instance
 * @param {any} palette the pack's rw-palette.json
 * @param {{ say?: (s: string) => void }} [deps]
 */
export function csaPlacedRecords(instances, palette, deps = {}) {
  const index = paletteIndex(palette);
  const records = [];
  const skipped = [];
  for (const inst of instances ?? []) {
    if (!inst || inst.pack !== CSA_PACK) { skipped.push({ uid: inst?.uid ?? null, why: 'not this pack' }); continue; }
    const e = index.get(inst.id);
    if (!e) { skipped.push({ uid: inst.uid, why: `no entry ${inst.id}` }); deps.say?.(`Come Sail Away: a placed ${inst.id} the palette does not name - skipped`); continue; }
    const at = Array.isArray(inst.at) && inst.at.length === 3 && inst.at.every((x) => Number.isFinite(x)) ? inst.at.map(Number) : null;
    if (!at) { skipped.push({ uid: inst.uid, why: 'no pose' }); continue; }
    const yaw = Number.isFinite(inst.yaw) ? Number(inst.yaw) : Number.isFinite(inst.rot) ? Number(inst.rot) : 0;
    const settings = {};
    for (const key of Object.keys(e.settings ?? {})) settings[key] = settingValue(e.settings, key, inst.settings?.[key]);
    records.push({ uid: inst.uid, id: e.id, prefab: e.record?.prefab ?? null, kind: e.record?.kind ?? e.kind, at, yaw, settings, placed_by: 'rw' });
  }
  return { records, skipped };
}

/** Whether a record is a hull - dressing the pool stands as a boat's model, never a Boat. */
export const isPlacedHull = (rec) => rec?.kind === 'hull' && typeof rec.prefab === 'number';
