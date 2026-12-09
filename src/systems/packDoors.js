// MB-0: the loose doors a vendor pack opens beside its Quests/ - each a pure pass over a glob table,
// so the node twin hands it a folder read from disk and the browser hands it Vite's glob. Only the vendors named
// (the packs that resolved on) are read; a hand-written vendor keeps its own loader.

import { textureEntry } from './textureReplacement.js';   // MB-F: the loose file naming, one spelling for every tier

const IMG_NAME = /^[A-Za-z0-9_]+\.IMG\.png$/i;

/**
 * The `Textures/Img` arm of the loose-texture door: `vendor/<pack>/Textures/Img/<NAME>.IMG.png`, a whole IMG picture
 * replaced by name (the paperdoll bodies BODY00I0.IMG..., the screens' backgrounds) - `[{ vendor, name, load }]`
 * with `name` upper-cased as dfmodImgImage keys it. A file whose name is not `<name>.IMG.png` is not a picture of
 * anything and is left (`refused`), never guessed at.
 */
export function packImgEntries(vendors, files) {
  const out = [];
  const refused = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/Textures\/Img\/([^/]+)$/.exec(path);
    if (!m || !vendors.includes(m[1])) continue;
    if (!IMG_NAME.test(m[2])) { refused.push({ vendor: m[1], file: m[2] }); continue; }
    out.push({ vendor: m[1], name: m[2].slice(0, -'.png'.length).toUpperCase(), load });
  }
  return { entries: out, refused };
}

// TryImportCifRci's own spelling (TextureReplacement.GetNameCifRci): `<FILE>.<CIF|RCI>_<record>-<frame>[_<suffix>]`,
// the suffix a weapon frame's metal; a talk portrait is `TFAC00I0.RCI_<archive><record:3>-0` (the resource packs' own).
const CIF_RCI_NAME = /^([A-Za-z0-9_]+\.(?:CIF|RCI))_(\d+)-(\d+)(?:_([A-Za-z0-9]+))?\.png$/i;

/**
 * M2-8b: the `Textures/CifRci` arm of the loose-texture door: `vendor/<pack>/Textures/CifRci/<FILE>.<CIF|RCI>_<record>-
 * <frame>.png`, one CIF/RCI record's picture by name, keyed as dfmodCifRciImage keys an attached mod's
 * (`TFAC00I0.RCI_1300001-0`, upper-cased) - `[{ vendor, file, record, frame, suffix, name, load }]`. A file the spelling
 * cannot name is left (`refused`), never guessed at. The flat replacer's `portrait: { faces: 'pack' }` names these.
 */
export function packCifRciEntries(vendors, files) {
  const out = [];
  const refused = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/Textures\/CifRci\/([^/]+)$/.exec(path);
    if (!m || !vendors.includes(m[1])) continue;
    const n = CIF_RCI_NAME.exec(m[2]);
    if (!n) { refused.push({ vendor: m[1], file: m[2] }); continue; }
    out.push({ vendor: m[1], file: n[1].toUpperCase(), record: Number(n[2]), frame: Number(n[3]), suffix: n[4] ?? null, name: m[2].slice(0, -'.png'.length).toUpperCase(), load });
  }
  const byName = (a, b) => (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  return { entries: out.sort(byName), refused: refused.sort((a, b) => (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : a.file < b.file ? -1 : a.file > b.file ? 1 : 0)) };
}

/**
 * The class-file overlay door: `vendor/<pack>/GameFiles/arena2/CLASS<NN>.CFG` over the player's ARENA2 (DFU reads a
 * loose GameFiles file before the game's own) - `[{ vendor, index, name, load }]`. `classFileOverlay` folds them to
 * one loader a class index, the LATER vendor name winning as DFU's later search path does.
 */
export function packClassFiles(vendors, files) {
  const out = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/GameFiles\/arena2\/(CLASS(\d{2})\.CFG)$/i.exec(path);
    if (!m || !vendors.includes(m[1])) continue;
    out.push({ vendor: m[1], index: Number(m[3]), name: m[2].toUpperCase(), load });
  }
  return out;
}
export function classFileOverlay(entries) {
  const sorted = [...entries].sort((a, b) => a.index - b.index || (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : 0));
  const out = new Map();
  for (const e of sorted) out.set(e.index, e);
  return out;
}

/** The name-bank door: `vendor/<pack>/Text/NameGen.txt` (the translation packs' format, nameHelper.js nameBanksOf) -
 *  `[{ vendor, load }]` in vendor order; the first on wins (one bank set stands at a time). */
export function packNameBanks(vendors, files) {
  const out = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/Text\/NameGen\.txt$/.exec(path);
    if (m && vendors.includes(m[1])) out.push({ vendor: m[1], load });
  }
  return out.sort((a, b) => (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : 0));
}

/** The sound door's listing: every file under `vendor/<pack>/Sound/` for the vendors named, as `{ vendor, rel, load }`
 *  with `rel` the path below `Sound/` (`SpriteSounds/182_53.wav`, `DynAmbience/Playlists/x.json`) - what the
 *  sprite-emitter and playlist laws read. */
export function packSoundFiles(vendors, files) {
  const out = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/Sound\/(.+)$/.exec(path);
    if (m && vendors.includes(m[1])) out.push({ vendor: m[1], rel: m[2], load });
  }
  return out;
}

/**
 * MB-F: the `Textures/` arm of the loose-texture door - `vendor/<pack>/Textures/<archive>_<record>-<frame>[_<dye>][_<map>].png`,
 * a record's frame replaced by name as TextureReplacement.TryImportTexture reads a loose file (textureReplacement.js
 * textureEntry's spelling). `[{ vendor, file, archive, record, frame, map, dye, load }]` for the vendors named; a file
 * the format cannot name is left (`refused`), never guessed at; a file in a deeper folder (`Textures/Img/`) is another
 * arm's and is passed by. FISH-H2: `named` maps a vendor to the picture names its pack.json lists under
 * `textures.named` - a host's by-name pictures (the fishing rod's) are passed by in silence, so the refusal keeps
 * meaning "a stranger".
 */
export function packTextureEntries(vendors, files, entryOf = textureEntry, named = {}) {
  const out = [];
  const refused = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/Textures\/([^/]+)$/.exec(path);
    if (!m || !vendors.includes(m[1])) continue;
    const e = entryOf(m[2]);
    if (!e) { if (!named[m[1]]?.includes(m[2].replace(/\.png$/i, ''))) refused.push({ vendor: m[1], file: m[2] }); continue; }
    out.push({ vendor: m[1], file: m[2], archive: e.archive, record: e.record, frame: e.frame, map: e.map, dye: e.dye, load });
  }
  const byName = (a, b) => (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
  return { entries: out.sort(byName), refused: refused.sort(byName) };
}

const BIOG_NAME = /^BIOG(\d{2})T(\d)\.TXT$/i;

/**
 * The pack BIOGs door (MB-C): `vendor/<pack>/BIOGs/BIOG<NN>T<S>.TXT`, BiogFile's own name in any case, over the
 * player's ARENA2 as DFU reads StreamingAssets/BIOGs before it - `[{ vendor, index, set, name, load }]`.
 */
export function packBiogFiles(vendors, files) {
  const out = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/BIOGs\/([^/]+)$/.exec(path);
    if (!m || !vendors.includes(m[1])) continue;
    const n = BIOG_NAME.exec(m[2]);
    if (!n) continue;
    out.push({ vendor: m[1], index: Number(n[1]), set: Number(n[2]), name: m[2].toUpperCase(), load });
  }
  return out;
}
/** One loader a (class index, set), keyed `${index}:${set}`, the LATER vendor name winning as classFileOverlay does. */
export function biogOverlay(entries) {
  const sorted = [...entries].sort((a, b) => a.index - b.index || a.set - b.set || (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : 0));
  const out = new Map();
  for (const e of sorted) out.set(`${e.index}:${e.set}`, e);
  return out;
}

/**
 * The pack Text door (MB-C): `vendor/<pack>/Text/<Name>.csv`, a DFU string-table csv, and the collection it patches.
 * A file named a built-in collection (any case) is DFU's own loose-Text law (tuo-locale's text_table_name); a file
 * named `<Mod>_<Suffix>` where `Internal_<Suffix>` is a built-in collection is the string extenders' law - Harbinger451's
 * `ClassesRedone_RSC.csv` is patched into `Internal_RSC`, `ClassesExpanded_Strings.csv` into `Internal_Strings`
 * (StringTableEntry.set_Value / AddEntry on the live table at Awake). Anything else names a collection the port has no
 * reader for and is left (`refused`). `collections` is DEFAULT_COLLECTION_NAMES' values.
 */
export function textCsvCollection(file, collections) {
  const m = /^([A-Za-z0-9_]+)\.csv$/i.exec(file);
  if (!m) return null;
  const stem = m[1];
  const exact = collections.find((c) => c.toLowerCase() === stem.toLowerCase());
  if (exact) return exact;
  const at = stem.lastIndexOf('_');
  if (at <= 0) return null;
  const want = `Internal_${stem.slice(at + 1)}`.toLowerCase();
  return collections.find((c) => c.toLowerCase() === want) ?? null;
}
export function packTextTables(vendors, files, collections) {
  const out = [];
  const refused = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/Text\/([^/]+)$/.exec(path);
    if (!m || !vendors.includes(m[1])) continue;
    const collection = textCsvCollection(m[2], collections);
    if (!collection) { if (/\.csv$/i.test(m[2])) refused.push({ vendor: m[1], file: m[2] }); continue; }
    out.push({ vendor: m[1], file: m[2], collection, load });
  }
  const by = (a, b) => (a.vendor < b.vendor ? -1 : a.vendor > b.vendor ? 1 : a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
  return { entries: out.sort(by), refused: refused.sort(by) };
}
