// MB-C: WHAT A VENDOR PACK LAYS OVER CHARACTER CREATION. Harbinger451's three chargen mods are data:
// career files (`GameFiles/arena2/CLASS<NN>.CFG`, which DFU reads from StreamingAssets/GameFiles before the player's
// ARENA2), question files (`BIOGs/BIOG<NN>T<S>.TXT`, StreamingAssets/BIOGs before ARENA2) and string-table csvs
// (`Text/*.csv`, the string extenders' set_Value/AddEntry on the live Internal_RSC / Internal_Strings). This module
// resolves the packs standing on once, hands the chargen session one loader a class and a question set, lists the
// classes a pack appends, and patches the packs' text in. The pure laws take the glob tables so node hands them a
// folder read from disk.
import { packClassFiles, classFileOverlay, packBiogFiles, biogOverlay, packTextTables } from './packDoors.js';
import { VENDOR_PACKS, modSetting, isModHeld } from './modSettings.js';
import { packsOn } from './packSwitches.js';
import { DEFAULT_COLLECTION_NAMES, patchLooseTable, loadStringTableCsv } from './textManager.js';
import { patchModRscRows } from '../formats/textRsc.js';
import { CLASS_CAREERS } from './chargen.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the globs are the bundler's alone
const CLASS_FILES = IN_BROWSER ? import.meta.glob('../../vendor/*/GameFiles/arena2/*.CFG', { query: '?url', import: 'default' }) : {};
const BIOG_FILES = IN_BROWSER ? import.meta.glob('../../vendor/*/BIOGs/*.TXT', { query: '?raw', import: 'default' }) : {};
const TEXT_FILES = IN_BROWSER ? import.meta.glob('../../vendor/*/Text/*.csv', { query: '?raw', import: 'default' }) : {};

const COLLECTIONS = Object.values(DEFAULT_COLLECTION_NAMES);
const RSC = DEFAULT_COLLECTION_NAMES.TextRSC;

/** The packs standing on, in the switch resolution's order (excludes and requires honoured, MB-0's law). */
export const vendorsOn = () => packsOn(VENDOR_PACKS, (v) => !isModHeld(v) && modSetting(v, 'Enabled') === true).on;

/**
 * The classes a pack APPENDS to the list: of the overlay's indices past the classic eighteen, the contiguous run
 * from eighteen up, less its LAST file - DFU reads CLASS files until one is missing and keeps the last as the custom
 * class's slot (classic's own CLASS18.CFG is a Knight copy for it; Classes Expanded ships CLASS34, a Necromancer
 * copy, for the same reason), so a run of one appends nothing. A gap ends the run: CLASS20 without CLASS19 is a file
 * DFU would never reach.
 * @param {Iterable<number>} indices @param {number} classicCount
 */
export function packClassIndices(indices, classicCount = CLASS_CAREERS.length) {
  const past = [...new Set(indices)].filter((i) => Number.isInteger(i) && i >= classicCount).sort((a, b) => a - b);
  const run = [];
  for (const i of past) {
    if (i !== classicCount + run.length) break;
    run.push(i);
  }
  run.pop();
  return run;
}

let _state = null;
function build(vendors, classFiles, biogFiles, textFiles) {
  return {
    vendors,
    classes: classFileOverlay(packClassFiles(vendors, classFiles)),
    biogs: biogOverlay(packBiogFiles(vendors, biogFiles)),
    text: packTextTables(vendors, textFiles, COLLECTIONS),
    textLoaded: null,
  };
}
const live = () => (_state ??= build(vendorsOn(), CLASS_FILES, BIOG_FILES, TEXT_FILES));
/** A test's own packs: `vendors` on, over the glob tables given (paths as the bundler names them). */
export function setChargenPacksForTest(vendors, { classFiles = {}, biogFiles = {}, textFiles = {} } = {}) {
  _state = build(vendors, classFiles, biogFiles, textFiles);
  return _state;
}
export const resetChargenPacks = () => { _state = null; };

const bytesOf = async (loaded) => {
  if (loaded instanceof Uint8Array) return loaded;
  if (loaded instanceof ArrayBuffer) return new Uint8Array(loaded);
  if (typeof loaded === 'string') return new Uint8Array(await (await fetch(loaded)).arrayBuffer());   // a `?url` glob answers the asset's URL
  return null;
};

/** The appended class indices of the packs standing on. */
export const appendedClassIndices = () => packClassIndices(live().classes.keys());
/** The vendor whose CLASS<index>.CFG stands, or null. */
export const packClassVendor = (index) => live().classes.get(index)?.vendor ?? null;
/** A pack's career file bytes for `index`, or null when no pack on carries one. */
export async function loadPackClassBytes(index) {
  const e = live().classes.get(index);
  return e ? bytesOf(await e.load()) : null;
}
/** A pack's question file text for (`index`, `set`), or null. */
export async function loadPackBiog(index, set = 0) {
  const e = live().biogs.get(`${index}:${set}`);
  if (!e) return null;
  const text = await e.load();
  return typeof text === 'string' ? text : new TextDecoder().decode(await bytesOf(text));
}

/**
 * The packs' string tables patched in, once: an `Internal_RSC` csv's numeric rows over TEXT.RSC for every reader
 * (textRsc.js's mod rows), every other collection's rows over every locale (textManager.js's loose layer). Vendor
 * then file order, so a later file's row replaces an earlier one's. Answers the rows that landed per collection.
 */
export async function loadPackText() {
  const s = live();
  if (!s.textLoaded) {
    s.textLoaded = (async () => {
      const landed = {};
      for (const e of s.text.entries) {
        const rows = loadStringTableCsv(await e.load());
        if (!rows) { console.warn(`[chargenPacks] vendor/${e.vendor}/Text/${e.file} would not parse`); continue; }
        const n = e.collection === RSC ? patchModRscRows(rows.filter(([k]) => /^\d+$/.test(k))) : patchLooseTable(e.collection, rows);
        landed[e.collection] = (landed[e.collection] ?? 0) + n;
      }
      for (const r of s.text.refused) console.warn(`[chargenPacks] vendor/${r.vendor}/Text/${r.file}: no collection of that name - left`);
      return landed;
    })();
  }
  return s.textLoaded;
}
