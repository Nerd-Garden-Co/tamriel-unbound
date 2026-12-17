// NEXUS (NX4) : A VENDORED PREFAB, DRAWN FROM ITS OWN MESH - every model id a vendored asset pack names in its
// Models/index.json (tools/rmbResourcePackExtract.mjs's files, CSA's readers), the port's stand-ins kept as the fallback.
//
// The root's law is MeshReplacement.ImportCustomGameobject's: the placement sets the instance's position and turn, the
// root keeps only its scale (the rocks' 6, the hills' 0.0025) - so a root's own position and turn are never the
// model's. The mesh is read in Unity's frame, which is the port's; colliders are not read, the game's own stand.
// A submesh wears its slot (the last slot on any submesh past the slots - Unity's rule, 53126/53129), each slot by:
//   1. a climate-aware piece (CustomRuntimeMaterials): the table's temperate entry when it names an archive the game
//      carries, left to the hosts' climate swap as the stand-in hills' 302_2 is (the table's own refinements - 104,
//      304, 4, 3 - are the mod's, not kept);
//   2. else the pack's picture: one named for a record (`1200_17-0`) is that record; one named for itself
//      (`Stone_3-0`, the rocks whose table names only the absent archive 2006) a record of RMBRP_PICTURE_ARCHIVE,
//      climate-free as DFU draws it;
//   3. else the classic record the material names; 4. else the stand-in boulder's rock for a climate-aware piece
//      (the rocks' second slot, `foreign`), nothing drawn for any other.
// Meshes are fetched on first ask (3.4 MB for the 104 ids the overhauls lay, of the pack's 34), the index once.

import { registerCustomModel, hasCustomModel, customAliasFor } from './customModels.js';
import { addVendorTextures, preloadTextureRecord } from '../systems/textureReplacement.js';
import { decodeMeshGeometry } from '../systems/comeSailAway/comeSailAwayModels.js';

export const RMBRP_VENDOR = 'rmb-resource-pack';
/** The pack's own named pictures (`Stone_3-0`, `BlueCloth`) as records of this archive, in index.json's first-seen order. */
export const RMBRP_PICTURE_ARCHIVE = 10528;
/** The climate table's temperate column - the one the hosts' swap starts from (ClimateBases.Temperate). */
export const TEMPERATE_CLIMATE = 'woodlands';
/** The rock the stand-in boulders wear (townStandIns.js ROCK): a climate-aware slot nothing else answers. */
export const FOREIGN_SLOT_ROCK = Object.freeze([302, 3]);
/** The pieces whose own mesh now answers before the stand-in (the pin shows each renders: crates/tuo-world/tests/pins/
 *  vendored_prefabs.json). A stand-in not listed here keeps answering as it did. */
export const RETIRED_STAND_INS = Object.freeze(new Set([
  52012, 52025, 52683, 53006, 53017, 53029, 53030, 53036, 53037, 53054, 53064, 53086,
  53100, 53101, 53108, 53115, 53118, 53123, 53140, 53141, 53143, 53144, 53170,
]));
/** The pack's `Vanilla` prefabs re-ship classic ARCH3D records (41227, 41606, the rocks 41704-41719): the player's own
 *  answer them, doors and all - DFU would draw the copies; the port keeps the records and swaps their climate itself. */
export const isVanillaFolder = (folder) => typeof folder === 'string' && /(^|\/)Vanilla$/.test(folder);

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone (ovh4's party card reached this door under node)
// eager URL strings, lazy bytes - layeredArmor.js's law; the globs cover every vendor's Models and Textures at once
const URLS = IN_BROWSER
  ? {
    ...import.meta.glob('../../vendor/*/Models/*.json', { eager: true, query: '?url', import: 'default' }),
    ...import.meta.glob('../../vendor/*/Models/meshes/*.bin', { eager: true, query: '?url', import: 'default' }),
    ...import.meta.glob('../../vendor/*/Textures/*.png', { eager: true, query: '?url', import: 'default' }),
  }
  : null;
/** The URL a vendor's file is served at: the glob's in a browser, the clone's path under node. */
export function vendorFileUrl(vendor, rel) {
  const key = `../../vendor/${vendor}/${rel}`;
  if (URLS) return URLS[key] ?? null;
  return new URL(key, import.meta.url).href;
}
/** The default loader: `json(rel)` and `bytes(rel)`, each a file under `vendor/<vendor>/` - fetched in a browser, read
 *  off the disk under node (a test's install reads the clone's own files, as modWorldData.js inflates a pack). */
export function fetchLoader(vendor, fetchFn = globalThis.fetch) {
  const get = async (rel) => {
    const url = vendorFileUrl(vendor, rel);
    if (!url) throw new Error(`${vendor}/${rel}: not served`);
    if (!IN_BROWSER && url.startsWith('file:')) {
      const fs = await import(/* @vite-ignore */ 'node:fs/promises');
      const bytes = new Uint8Array(await fs.readFile(new URL(url)));
      return { json: async () => JSON.parse(new TextDecoder().decode(bytes)), arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
    }
    const r = await fetchFn(url);
    if (!r || !r.ok) throw new Error(`${vendor}/${rel}: ${r?.status ?? 'no answer'}`);
    return r;
  };
  return {
    json: async (rel) => (await get(rel)).json(),
    bytes: async (rel) => new Uint8Array(await (await get(rel)).arrayBuffer()),
  };
}

/** A picture named for a record - `<archive>_<record>-<frame>` - as that record; a picture named for itself, null. */
export function recordPictureName(name) {
  const m = /^(\d+)_(\d+)-(\d+)$/.exec(String(name ?? ''));
  return m ? { archive: Number(m[1]), record: Number(m[2]), frame: Number(m[3]) } : null;
}
/** The pack's named pictures by record: first seen walking the index's prefabs by id (the Rust walks the same). */
export function namedPictures(index) {
  const records = new Map();
  const ids = Object.keys(index?.prefabs ?? {}).map(Number).sort((a, b) => a - b);
  for (const id of ids) {
    for (const name of index.prefabs[id].pictures ?? []) {
      if (!recordPictureName(name) && !records.has(name)) records.set(name, records.size);
    }
  }
  return records;
}

/**
 * The slot law (the header's) for slot `k` of `prefab` (index.json's entry): { resolves, archive, record, frame, name }
 * - `resolves` one of climate | picture | classic | standIn | none.
 * @param {any} prefab
 * @param {number} k
 * @param {any} runtime runtime-materials.json
 * @param {Map<string, number>} pictures namedPictures'
 * @param {number} [pictureArchive]
 */
export function resolveSlot(prefab, k, runtime, pictures, pictureArchive = RMBRP_PICTURE_ARCHIVE) {
  const slot = prefab.slots?.[k] ?? null;
  const foreign = new Set(runtime?.foreignArchives ?? []);
  if (prefab.climate && prefab.climateKey != null) {
    const column = runtime?.climate?.[prefab.climateKey]?.[TEMPERATE_CLIMATE]?.default ?? null;
    const entry = column?.[k] ?? null;
    if (entry && Number.isInteger(entry[0]) && !foreign.has(entry[0])) return { resolves: 'climate', archive: entry[0], record: entry[1] ?? 0, frame: 0, name: null };
  }
  if (slot?.picture) {
    const rec = recordPictureName(slot.picture);
    if (rec) return { resolves: 'picture', ...rec, name: slot.picture };
    const record = pictures.get(slot.picture);
    if (record != null) return { resolves: 'picture', archive: pictureArchive, record, frame: 0, name: slot.picture };
  }
  if (Array.isArray(slot?.classic) && Number.isInteger(slot.classic[0])) return { resolves: 'classic', archive: slot.classic[0], record: slot.classic[1] ?? 0, frame: 0, name: null };
  if (prefab.climate) return { resolves: 'standIn', archive: FOREIGN_SLOT_ROCK[0], record: FOREIGN_SLOT_ROCK[1], frame: 0, name: null };
  return { resolves: 'none', archive: null, record: null, frame: 0, name: null };
}
/** Every slot of a prefab, resolved. */
export function resolveSlots(prefab, runtime, pictures, pictureArchive = RMBRP_PICTURE_ARCHIVE) {
  return (prefab.slots ?? []).map((_, k) => resolveSlot(prefab, k, runtime, pictures, pictureArchive));
}

/**
 * The model drawn for a prefab: its mesh at the root's scale, each submesh on its slot's picture (the header's
 * law); null when nothing of it is drawable.
 * @param {ReturnType<typeof decodeMeshGeometry>} g
 * @param {any} prefab index.json's entry (its `scale`)
 * @param {ReturnType<typeof resolveSlots>} slots
 */
export function prefabModel(g, prefab, slots) {
  if (!g || !slots?.length || !g.subMeshes.length) return null;
  const s = prefab.scale ?? [1, 1, 1];
  const [sx, sy, sz] = [Number(s[0]) || 1, Number(s[1]) || 1, Number(s[2]) || 1];
  const n = g.vertexCount;
  const positions = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) { positions[v * 3] = g.positions[v * 3] * sx; positions[v * 3 + 1] = g.positions[v * 3 + 1] * sy; positions[v * 3 + 2] = g.positions[v * 3 + 2] * sz; }
  let normals = g.normals;
  if (sx !== sy || sy !== sz) {
    // a normal under an uneven scale turns by the inverse: the same unit vector read off the scaled face
    normals = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      const x = g.normals[v * 3] / sx, y = g.normals[v * 3 + 1] / sy, z = g.normals[v * 3 + 2] / sz;
      const l = Math.hypot(x, y, z) || 1;
      normals[v * 3] = x / l; normals[v * 3 + 1] = y / l; normals[v * 3 + 2] = z / l;
    }
  }
  const subMeshes = [];
  for (let j = 0; j < g.subMeshes.length; j++) {
    const sm = g.subMeshes[j], slot = slots[Math.min(j, slots.length - 1)];
    if (!sm.primitiveCount || !slot || slot.resolves === 'none') continue;
    subMeshes.push({ textureArchive: slot.archive, textureRecord: slot.record, startIndex: sm.startIndex, primitiveCount: sm.primitiveCount });
  }
  if (!subMeshes.length) return null;
  return { positions, normals, uvs: g.uvs, indices: g.indices, subMeshes, doors: [] };
}

/** The ids of an index the door registers: a mesh prefab outside the `Vanilla` folders, with a mesh named. */
export function doorIds(index) {
  return Object.entries(index?.prefabs ?? {})
    .filter(([, p]) => p && p.kind === 'mesh' && typeof p.mesh === 'string' && !isVanillaFolder(p.folder))
    .map(([id]) => Number(id)).sort((a, b) => a - b);
}

const _installed = new Map();   // vendor -> { ids, pictures, skipped }
/** What the door registered for a vendor - its ids, its named pictures, the ids left to another registration. */
export const vendoredPrefabsInstalled = (vendor = RMBRP_VENDOR) => _installed.get(vendor) ?? null;

/**
 * Register every id `vendor`'s Models/index.json names (doorIds) - fetched once here - each fetched and built on its
 * first ask. `fallback(id)` is the stand-in builder for an id the port stood in (RMBRP_PIECES), kept as the synchronous
 * answer and the answer when the mesh will not come; an id with a stand-in and not in `retired` keeps the stand-in
 * registration untouched. An id another registration answers already (a peer mod's, an alias) is left to it. Answers
 * how many ids were registered; a vendor whose index will not load registers none and says so once.
 * @param {{ vendor?: string, isOn?: () => boolean, fallback?: (id: number) => any, retired?: any, load?: any, pictureArchive?: any, log?: any }} [doors]
 */
export async function installVendoredPrefabs({ vendor = RMBRP_VENDOR, isOn = () => true, fallback = () => null, retired = RETIRED_STAND_INS, load = null, pictureArchive = RMBRP_PICTURE_ARCHIVE, log = console } = {}) {
  if (_installed.has(vendor)) return _installed.get(vendor).ids.length;
  const files = load ?? fetchLoader(vendor);
  let index;
  try { index = await files.json('Models/index.json'); } catch (e) {
    log?.warn?.(`[${vendor}] the pack's index did not load - its pieces stand as the port's own`, e?.message ?? e);
    _installed.set(vendor, { ids: [], pictures: new Map(), skipped: [] });
    return 0;
  }
  const pictures = namedPictures(index);
  addVendorTextures([...pictures].map(([name, record]) => ({
    archive: pictureArchive, record, fileName: `${vendor}-${name}`, standIn: true, gate: isOn, lazy: true,
    load: () => files.bytes(`Textures/${name}.png`),
  })));
  // runtime-materials.json and meshes.json on the first mesh asked; each binary on its own first ask, shared by the
  // meshes written into it
  let tables = null;
  const tablesOf = () => (tables ??= Promise.all([files.json('Models/runtime-materials.json'), files.json('Models/meshes.json')]).then(([runtime, meshes]) => ({ runtime, meshes })));
  const bins = new Map();
  const binOf = (bin) => { if (!bins.has(bin)) bins.set(bin, files.bytes(`Models/${bin}`)); return bins.get(bin); };
  const ids = [], skipped = [];
  for (const id of doorIds(index)) {
    const standIn = fallback(id);
    if (standIn && !retired.has(id)) { skipped.push(id); continue; }
    if (!standIn && (hasCustomModel(id) || customAliasFor(id))) { skipped.push(id); continue; }
    const prefab = index.prefabs[id];
    const buildAsync = async () => {
      try {
        const { runtime, meshes } = await tablesOf();
        const entry = meshes[prefab.mesh];
        if (!entry) throw new Error(`mesh ${prefab.mesh} is not in meshes.json`);
        const g = decodeMeshGeometry(entry, await binOf(entry.bin));
        const slots = resolveSlots(prefab, runtime, pictures, pictureArchive);
        // the pictures are registered lazy (an archive's preload never decodes them), and the pipeline uploads a
        // model's materials synchronously as it lands: a slot's picture not decoded by then went up as the WD3
        // clear placeholder, drawn opaque - a black rock. Decoded here, per record, before the model is handed over.
        await Promise.all(slots.filter((s) => s.resolves === 'picture' && s.archive === pictureArchive).map((s) => preloadTextureRecord(s.archive, s.record, s.frame)));
        const model = prefabModel(g, prefab, slots);
        if (!model) throw new Error('nothing of it is drawable');
        return model;
      } catch (e) {
        log?.warn?.(`[${vendor}] model ${id} (${prefab.mesh}) did not build - ${standIn ? 'the stand-in draws' : 'nothing drawn'}:`, e?.message ?? e);
        return standIn ? standIn() : null;
      }
    };
    registerCustomModel(id, () => (standIn ? standIn() : null), isOn, { buildAsync });
    ids.push(id);
  }
  _installed.set(vendor, { ids, pictures, skipped });
  return ids.length;
}
/** Test seam. */
export function _resetVendoredPrefabs() { _installed.clear(); }
