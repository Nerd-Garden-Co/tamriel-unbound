// M2-8b: the CIF/RCI arm of the loose-texture door on the screens - a vendor pack's `Textures/CifRci/
// <FILE>.<CIF|RCI>_<record>-<frame>.png` stands in for that one record's picture, as TextureReplacement.TryImportCifRci
// reads a loose file before any mod's bundle. The shape is packImg.js's: only the packs standing on answer, in pack-name
// order, the first carrying the name; a picture is decoded once per pack and kept. The first customer is the flat
// replacer's `portrait: { faces: 'pack', file }` (world/flatReplace/apply.js) - Elves & Beastfolk's 43 talk faces.
import { packCifRciEntries } from './packDoors.js';
import { decodePng } from './textureReplacement.js';
import { PACK_VENDORS, modSetting, isModHeld } from './modSettings.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone
const CIF_RCI_FILES = IN_BROWSER
  ? import.meta.glob('../../vendor/*/Textures/CifRci/*.png', { eager: true, query: '?url', import: 'default' })
  : {};

const packOn = (vendor) => !isModHeld(vendor) && modSetting(vendor, 'Enabled') === true;
const byVendor = (a, b) => (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : 0);

const fetchBytes = (url) => async () => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};

/** dfmodTextures' key for one record: `<FILE>_<record>-<frame>`, upper-cased. */
export const cifRciKey = (file, record, frame = 0) => `${String(file).toUpperCase()}_${record}-${frame}`;

/**
 * The table a pack set makes: `NAME -> [{ vendor, load }]` in pack-name order, every pack carrying the name kept so the
 * live switches pick among them; a file the arm cannot name is warned once. Pure over the glob table.
 * @param {readonly string[]} vendors @param {Record<string, any>} files
 */
export function packCifRciTable(vendors, files, toLoad = (v) => (typeof v === 'function' ? v : fetchBytes(v))) {
  const { entries, refused } = packCifRciEntries(vendors, files);
  for (const r of refused) console.warn(`[packCifRci] vendor/${r.vendor}/Textures/CifRci/${r.file}: not a <FILE>.CIF|RCI_<record>-<frame>.png name, not registered`);
  const table = new Map();
  for (const e of entries.sort(byVendor)) {
    if (!table.has(e.name)) table.set(e.name, []);
    table.get(e.name).push({ vendor: e.vendor, load: toLoad(e.load) });
  }
  return table;
}

let _table = new Map();
let _on = packOn;
let _decode = decodePng;
const _pictures = new Map();   // `${vendor}/${NAME}` -> Promise<picture | null>

/** One call per boot: the packs' CifRci files on the arm. Answers how many names registered. */
export function installPackCifRci({ vendors = PACK_VENDORS, files = CIF_RCI_FILES, on = packOn, decode = decodePng } = {}) {
  _table = packCifRciTable(vendors, files);
  _on = on;
  _decode = decode;
  _pictures.clear();
  return _table.size;
}

/** Whether any pack ON carries the record's picture now. */
export const hasPackCifRci = (file, record, frame = 0) => hasPackCifRciNamed(cifRciKey(file, record, frame));
export const hasPackCifRciNamed = (name) => (_table.get(String(name).toUpperCase()) ?? []).some((e) => _on(e.vendor));

/**
 * The first pack ON carrying the name (`TFAC00I0.RCI_1300001-0`), its picture decoded (`{ width, height, data }`,
 * RGBA) - a Promise, null when no pack on carries it; a file that will not load or decode answers null (the attached
 * mods' door, then the classic record, stand) and is not asked again this session.
 */
export function packCifRciNamed(name) {
  const key = String(name).toUpperCase();
  const hit = (_table.get(key) ?? []).find((e) => _on(e.vendor));
  if (!hit) return Promise.resolve(null);
  const id = `${hit.vendor}/${key}`;
  if (!_pictures.has(id)) {
    _pictures.set(id, hit.load().then((bytes) => _decode(bytes)).catch((e) => { console.warn(`[packCifRci] ${id} would not load:`, e?.message ?? e); return null; }));
  }
  return _pictures.get(id);
}
/** dfmodCifRciImage's spelling: the file, the record and the frame. */
export const packCifRciImage = (file, record, frame = 0) => packCifRciNamed(cifRciKey(file, record, frame));

/** The pack's picture first, else whatever the fallback (an attached mod's door) answers for the name. */
export async function packCifRciFirst(name, fallback) {
  return (await packCifRciNamed(name)) ?? (fallback ? await fallback(name) : null);
}

export function _resetPackCifRciForTests() { _table = new Map(); _on = packOn; _decode = decodePng; _pictures.clear(); }
