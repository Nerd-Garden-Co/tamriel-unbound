// MB-B: BookReplacement.cs's custom books, read out of the vendor packs. A pack keeps its books under
// `vendor/<pack>/Books/` (BOK files) and names them in `Books/Mapping/*.json` (BookMappingEntry: Name, Title, ID,
// IsUnique, WhenVarSet); FindAdditionalBooks registers every entry whose id no classic book holds, and from then on the
// id draws, titles and opens like a classic one (GetBookFileName answers the entry's Name, OpenBook reads the loose
// file, the price is the file's own header - only a BOK-named file rolls the classic price). Only the packs standing on
// register; the pure passes take a glob table so node hands them a folder read from disk.
import { BOOK_ID_TITLES } from './booksData.js';
import { isPortBook } from './portBooks.js';
import { PACK_VENDORS, modSetting, isModHeld } from './modSettings.js';

/** The Ark'ay alias no mapping may take (BookReplacement.cs). */
export const RESERVED_BOOK_ID = 10000;

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the globs are the bundler's alone
const MAPPING_FILES = IN_BROWSER
  ? import.meta.glob('../../vendor/*/Books/Mapping/*.json', { eager: true, import: 'default' })
  : {};
const BOOK_FILES = IN_BROWSER
  ? import.meta.glob(['../../vendor/*/Books/*.TXT', '../../vendor/*/Books/*.txt'], { eager: true, query: '?url', import: 'default' })
  : {};

const byVendor = (a, b) => (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const int = (v) => (Number.isInteger(v) ? v : typeof v === 'string' && /^-?\d+$/.test(v.trim()) ? Number(v) : null);

/**
 * The mapping files of the vendors named, vendor then file order; a file named `...IDs.json` is not a mapping.
 * @param {readonly string[]} vendors @param {Record<string, any>} files
 */
export function packBookMappings(vendors, files) {
  const out = [];
  for (const [path, json] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/Books\/Mapping\/([^/]+\.json)$/.exec(path);
    if (!m || !vendors.includes(m[1]) || /IDs\.json$/.test(m[2])) continue;
    out.push({ vendor: m[1], file: m[2], rows: Array.isArray(json) ? json : [] });
  }
  return out.sort(byVendor);
}

/** The ids a mapping may not take: the classic books' and the port's own. */
export const bookIdTaken = (id) => BOOK_ID_TITLES.has(id) || isPortBook(id);

/**
 * FindAdditionalBooks' registration loop over the mappings, in order: an entry without a name, a title or an id, one
 * whose id is taken or reserved, and a second entry for an id already registered are refused with the reason.
 * @param {ReturnType<typeof packBookMappings>} mappings @param {(id: number) => boolean} taken
 */
export function readPackBookEntries(mappings, taken = bookIdTaken) {
  const entries = new Map();
  const refused = [];
  for (const { vendor, file, rows } of mappings) {
    for (const r of rows) {
      const o = r && typeof r === 'object' ? r : {};
      const e = { vendor, name: str(o.Name), title: str(o.Title), id: int(o.ID) ?? 0, isUnique: o.IsUnique === true, whenVarSet: int(o.WhenVarSet) };
      if (!e.name || !e.title || !e.id) refused.push({ vendor, file, id: e.id, title: e.title, reason: 'lacks its name, title or id' });
      else if (taken(e.id) || e.id === RESERVED_BOOK_ID || entries.has(e.id)) refused.push({ vendor, file, id: e.id, title: e.title, reason: `cannot take id ${e.id}` });
      else entries.set(e.id, Object.freeze(e));
    }
  }
  return { entries, refused };
}

/**
 * The book files of the vendors named: vendor -> upper-cased file name -> its loader (a url, or a function answering
 * the bytes). File.Exists meets the name in any case on DFU's Windows, so the lookup is case-blind.
 * @param {readonly string[]} vendors @param {Record<string, any>} files
 */
export function packBookFiles(vendors, files) {
  const out = new Map();
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/Books\/([^/]+)$/.exec(path);
    if (!m || !vendors.includes(m[1])) continue;
    if (!out.has(m[1])) out.set(m[1], new Map());
    out.get(m[1]).set(m[2].toUpperCase(), load);
  }
  return new Map([...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

const packOn = (vendor) => !isModHeld(vendor) && modSetting(vendor, 'Enabled') === true;

function build(vendors, mappingFiles, bookFiles) {
  const { entries, refused } = readPackBookEntries(packBookMappings(vendors, mappingFiles));
  for (const r of refused) console.warn(`[packBooks] vendor/${r.vendor}/Books/Mapping/${r.file}: "${r.title ?? '?'}" ${r.reason}`);
  return { entries, files: packBookFiles(vendors, bookFiles), prices: new Map() };
}

let _live = null;
/** The packs' books, read once from the packs standing on; a switch flipped takes effect when the game next loads. */
function live() {
  if (!_live) _live = build(PACK_VENDORS.filter(packOn), MAPPING_FILES, BOOK_FILES);
  return _live;
}
/** Test seam: the packs to stand as live, or null to forget them. */
export function setPackBooksForTest(vendors, mappingFiles = {}, bookFiles = {}) {
  _live = vendors ? build(vendors, mappingFiles, bookFiles) : null;
}

export const packBookIds = () => [...live().entries.keys()];
export const packBookEntry = (id) => live().entries.get(id) ?? null;
export const isPackBook = (id) => live().entries.has(id);
export const packBookTitle = (id) => packBookEntry(id)?.title ?? null;
/** GetBookFileName's mapped arm: the entry's Name, as the pack names the file. */
export const packBookFileName = (id) => packBookEntry(id)?.name ?? null;

/** BookReplacement.BookMeetsConditions: an id the mapping does not hold has none; a mapped book is drawn when it is
 *  not unique and the global it waits on, if any, is set. */
export function packBookMeetsConditions(id, globalVarSet) {
  const e = packBookEntry(id);
  if (!e) return true;
  return !e.isUnique && (e.whenVarSet == null || !!globalVarSet?.(e.whenVarSet));
}

/** The loader of a book file by name - the first pack, in name order, that carries it (DFU reads one Books/ folder). */
export function packBookLoader(name) {
  const key = String(name ?? '').toUpperCase();
  for (const files of live().files.values()) {
    const load = files.get(key);
    if (load != null) return load;
  }
  return null;
}

/** The file's bytes, or null when no pack carries it: a function loader answers them, a url is fetched. */
export async function packBookBytes(name) {
  const load = packBookLoader(name);
  if (load == null) return null;
  if (typeof load === 'function') return load();
  const r = await fetch(load);
  if (!r.ok) throw new Error(`[packBooks] ${name}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

/** A pack book's price is its header's, 0 included (`value = bookFile.Price`); null until the host has warmed it. */
export const packBookPrice = (id) => live().prices.get(id) ?? null;
export function setPackBookPrice(id, price) {
  if (Number.isFinite(price) && price >= 0 && live().entries.has(id)) live().prices.set(id, Math.trunc(price));
}
