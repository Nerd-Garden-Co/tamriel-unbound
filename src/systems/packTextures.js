// MB-F: a vendor pack's `Textures/` on the texture door (TextureReplacement.cs's loose files, read out
// of `vendor/<pack>/Textures/` by name) - each file a vendored entry gated by its pack's switch, so a pack switched
// off draws the classic record and a pack switched on answers the moment its archive is next asked. Only the packs
// standing on register; the pure pass (packDoors.js packTextureEntries) takes a glob table so node hands it a folder.
import { packTextureEntries } from './packDoors.js';
import { addVendorTextures } from './textureReplacement.js';
import { PACK_VENDORS, VENDOR_PACKS, modSetting, isModHeld } from './modSettings.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone
const TEXTURE_FILES = IN_BROWSER
  ? import.meta.glob('../../vendor/*/Textures/*.png', { eager: true, query: '?url', import: 'default' })
  : {};

const packOn = (vendor) => !isModHeld(vendor) && modSetting(vendor, 'Enabled') === true;

/** The URL glob's value is the served address; a loader fetches it to bytes (the door reads PNG bytes). */
const fetchBytes = (url) => async () => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};

/**
 * The entries a pack set registers: every file of the vendors named, each behind its own pack's live switch; a
 * file the format cannot name is warned once - unless the pack lists it (`named`, FISH-H2: a widget's by-name
 * pictures). Pure over the table (`files` maps a glob path to a URL or a loader).
 * @param {readonly string[]} vendors @param {Record<string, any>} files @param {(vendor: string) => boolean} on
 * @param {(v: any) => any} [toLoad] @param {Record<string, readonly string[]>} [named]
 * @param {ReadonlySet<string> | null} [warnFor] the vendors whose strangers are worth a warning (null: all) - a data/world pack's
 *  other pictures are read by its own host by name, not by this door
 */
export function packTextureRegistrations(vendors, files, on = packOn, toLoad = (v) => (typeof v === 'function' ? v : fetchBytes(v)), named = {}, warnFor = null) {
  const { entries, refused } = packTextureEntries(vendors, files, undefined, named);
  for (const r of refused) if (!warnFor || warnFor.has(r.vendor)) console.warn(`[packTextures] vendor/${r.vendor}/Textures/${r.file}: not a <archive>_<record>-<frame> name, not registered`);
  return entries.map((e) => ({
    archive: e.archive, record: e.record, frame: e.frame, map: e.map, dye: e.dye,
    fileName: `${e.vendor}/${e.file}`, gate: () => on(e.vendor), load: toLoad(e.load),
  }));
}

/** The by-name pictures each pack lists, by vendor (pack.json `textures.named`). */
export const packNamedPictures = (defs = VENDOR_PACKS) => Object.fromEntries(defs.filter((d) => d.textures?.named?.length).map((d) => [d.name, d.textures.named]));

let _installed = 0;
/** One call per boot: the packs' files join the vendor tier. Answers how many registered. */
export function installPackTextures({ vendors = PACK_VENDORS, files = TEXTURE_FILES, on = packOn, named = packNamedPictures(), defs = VENDOR_PACKS } = {}) {
  const warnFor = new Set(defs.filter((d) => d.kind === 'textures').map((d) => d.name));   // only a textures pack's strangers are a mistake of its own
  _installed = addVendorTextures(packTextureRegistrations(vendors, files, on, undefined, named, warnFor));
  return _installed;
}
export const packTexturesInstalled = () => _installed;
