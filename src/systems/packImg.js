// MB-W: the Img arm of the loose-texture door on the screens - a vendor pack's `Textures/Img/<NAME>.IMG.png`
// stands in for the whole IMG picture of that name, as TextureReplacement.TryImportImage reads a loose file before any
// mod's bundle. Only the packs standing on answer, in pack-name order, the first carrying the name; a picture is decoded
// once per pack and kept, so a switch flipped mid-session changes the answer without a second decode.
import { packImgEntries } from './packDoors.js';
import { decodePng } from './textureReplacement.js';
import { PACK_VENDORS, modSetting, isModHeld } from './modSettings.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone
const IMG_FILES = IN_BROWSER
  ? import.meta.glob('../../vendor/*/Textures/Img/*.png', { eager: true, query: '?url', import: 'default' })
  : {};

const packOn = (vendor) => !isModHeld(vendor) && modSetting(vendor, 'Enabled') === true;
const byVendor = (a, b) => (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : 0);

/** The URL glob's value is the served address; a loader fetches it to bytes (the decoder reads PNG bytes). */
const fetchBytes = (url) => async () => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};

/**
 * The table a pack set makes: `NAME.IMG -> [{ vendor, load }]` in pack-name order, every pack carrying the name kept
 * so the live switches pick among them; a file the arm cannot name is warned once. Pure over the glob table (`files`
 * maps a glob path to a URL or a loader).
 * @param {readonly string[]} vendors @param {Record<string, any>} files
 */
export function packImgTable(vendors, files, toLoad = (v) => (typeof v === 'function' ? v : fetchBytes(v))) {
  const { entries, refused } = packImgEntries(vendors, files);
  for (const r of refused) console.warn(`[packImg] vendor/${r.vendor}/Textures/Img/${r.file}: not a <NAME>.IMG.png name, not registered`);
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
const _pictures = new Map();   // `${vendor}/${NAME.IMG}` -> Promise<picture | null>

/** One call per boot: the packs' Img files on the arm. Answers how many names registered. */
export function installPackImg({ vendors = PACK_VENDORS, files = IMG_FILES, on = packOn, decode = decodePng } = {}) {
  _table = packImgTable(vendors, files);
  _on = on;
  _decode = decode;
  _pictures.clear();
  return _table.size;
}

/** Whether any pack ON carries the picture now. */
export const hasPackImg = (name) => (_table.get(String(name).toUpperCase()) ?? []).some((e) => _on(e.vendor));

/**
 * The first pack ON carrying `name`, its picture decoded (`{ width, height, data }`, RGBA) - a Promise, null when
 * no pack on carries it; a file that will not load or decode answers null (the classic picture stands) and is not
 * asked again this session.
 */
export function packImgImage(name) {
  const key = String(name).toUpperCase();
  const hit = (_table.get(key) ?? []).find((e) => _on(e.vendor));
  if (!hit) return Promise.resolve(null);
  const id = `${hit.vendor}/${key}`;
  if (!_pictures.has(id)) {
    _pictures.set(id, hit.load().then((bytes) => _decode(bytes)).catch((e) => { console.warn(`[packImg] ${id} would not load:`, e?.message ?? e); return null; }));
  }
  return _pictures.get(id);
}

/** The pack's picture first, else whatever the fallback (an attached mod's door) answers for the name. */
export async function packImgFirst(name, fallback) {
  return (await packImgImage(name)) ?? (fallback ? await fallback(name) : null);
}

export function _resetPackImgForTests() { _table = new Map(); _on = packOn; _decode = decodePng; _pictures.clear(); }
