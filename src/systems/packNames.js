// MB-B: a vendor pack's name banks (`vendor/<pack>/Text/NameGen.txt`, MB-0's packNameBanks door)
// standing where a translation pack's NameGen.txt stands in DFU (NameHelper.LoadNameGenData reads one file from
// StreamingAssets/Text). The banks are read at the first name made, synchronously (nameHelper.js session), so the
// host preloads the text once at boot; the first pack on, in name order, is the one that stands.
// M2-1 (f): beside its NameGen.txt a pack may ship `Text/NameGen-<variant>.txt` (a second member of
// the bank set, drawn as one pool with the first - characters/namePool.js) and `Text/NameGen[-<variant>].ascii.txt`
// (a member's plain-ASCII twin, the spelling shown where the font lacks a glyph - characters/nameGlyphs.js); they
// are preloaded with it, from the same pack only.
import { packNameBanks } from './packDoors.js';
import { PACK_VENDORS, modSetting, isModHeld } from './modSettings.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone
const FILES = IN_BROWSER ? import.meta.glob('../../vendor/*/Text/NameGen*.txt', { query: '?raw', import: 'default' }) : {};

const packOn = (vendor) => !isModHeld(vendor) && modSetting(vendor, 'Enabled') === true;

const EMPTY = Object.freeze({ text: null, ascii: null, variant: null, variantAscii: null });
let _files = EMPTY;
let _vendor = null;

/** The sibling files of a pack's NameGen.txt: `{ ascii, variant, variantAscii }` loaders, or null each; the first
 *  variant by name is the one (one pool of two members). */
export function packNameSiblings(vendor, files) {
  const out = { ascii: null, variant: null, variantAscii: null, variantName: null };
  const twins = {};
  for (const path of Object.keys(files).sort()) {
    const m = /vendor\/([^/]+)\/Text\/NameGen(?:-([a-z0-9]+))?(\.ascii)?\.txt$/.exec(path);
    if (!m || m[1] !== vendor) continue;
    const [, , variant, ascii] = m;
    if (ascii) twins[variant ?? ''] = files[path];
    else if (variant && !out.variant) { out.variant = files[path]; out.variantName = variant; }
  }
  out.ascii = twins[''] ?? null;
  out.variantAscii = out.variantName ? twins[out.variantName] ?? null : null;
  return out;
}

const readOr = async (load, what, vendor) => {
  if (!load) return null;
  try { return String(await load()); } catch (err) {
    console.warn(`[packNames] vendor/${vendor}/Text/${what} would not read: ${err?.message ?? err}`);
    return null;
  }
};

/** The boot's read: the first pack on that ships a bank; answers its vendor, or null when none stands. */
export async function preloadPackNameBank(files = FILES, vendors = PACK_VENDORS.filter(packOn)) {
  const first = packNameBanks(vendors, files)[0];
  if (!first) { _files = EMPTY; _vendor = null; return null; }
  const text = await readOr(first.load, 'NameGen.txt', first.vendor);
  if (text == null) { _files = EMPTY; _vendor = null; return null; }
  const sib = packNameSiblings(first.vendor, files);
  _files = {
    text,
    ascii: await readOr(sib.ascii, 'NameGen.ascii.txt', first.vendor),
    variant: await readOr(sib.variant, `NameGen-${sib.variantName}.txt`, first.vendor),
    variantAscii: await readOr(sib.variantAscii, `NameGen-${sib.variantName}.ascii.txt`, first.vendor),
  };
  _vendor = first.vendor;
  return _vendor;
}

/** The pack's NameGen text standing, or null (nameHelper.js loadNameGenData reads it after the language's own). */
export const packNameGenText = () => _files.text;
/** The pack's sibling texts: `{ ascii, variant, variantAscii }`, each null where the pack ships none. */
export const packNameGenSiblings = () => ({ ascii: _files.ascii, variant: _files.variant, variantAscii: _files.variantAscii });
export const packNameGenVendor = () => _vendor;

/** Test seam. */
export function setPackNameGenForTest(text, vendor = 'test-pack', siblings = {}) {
  _files = text == null ? EMPTY : { text, ascii: siblings.ascii ?? null, variant: siblings.variant ?? null, variantAscii: siblings.variantAscii ?? null };
  _vendor = text == null ? null : vendor;
}
