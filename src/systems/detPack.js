// NEXUS : DAGGERFALL EXPANDED TEXTURES SHIPS WITH THE PORT - THE REFERENCED SUBSET, ON THE TEXTURE DOOR AS A MOD.
//
// DET 1.3.0 (Ninelan-Ruinar, Nexus 307) is 2,335 pictures; the owner's rule puts the REFERENCED subset on
// the web - the billboard archives 10009-10026 the vendored location overhauls lay flats of, 1,168 pictures, 1.8 MB - and
// the whole bundle in the Rust build. tools/detExtract.mjs writes the subset under vendor/det/Textures/ and the index
// vendor/det/det.index.json in the shape an attached bundle's would carry, so the mod registers in the texture-mod door
// (systems/dfmodTextures.js setShippedDfmods) beside Vanilla Enhanced and the player's own mods - one load order, one
// walk; only where a picture comes from differs: the bundler's URL for the vendored file (world/vendoredPrefabs.js
// vendorFileUrl, the same glob the meshes ride), fetched the first time a picture is drawn, never at boot.
//
// The town packs name a few records by DET's OLD archive numbers (detStandIns.js DET_OLD_ARCHIVES: 1010 for 10010, 1021,
// 1025); the index registers each shipped record under the old number too (`aliases`), so those placements draw DET's
// own picture where the stand-in drew Daggerfall's. The mod's switch is modSettings 'det' (Enabled, the World tab); the
// Replacement packs card lists it with the other shipped mods and the player's choice there wins (dfmodTextures.js
// DFMOD_SHIPPED_PREF).

import pack from '../../vendor/det/det.index.json' with { type: 'json' };
import { vendorFileUrl } from '../world/vendoredPrefabs.js';
import { modSetting } from './modSettings.js';

export const DET_VENDOR = 'det';
/** The pack's source and version, as the index records them. */
export const DET_PACK_SOURCE = Object.freeze({ nexus: pack.Nexus, source: pack.Source, version: pack.Version, author: pack.Author, bundleSha256: pack.BundleSha256 });
/** The shipped mod (one): `{ key, dir, index, aliases, url }` - `url(name)` the served file of a registered name. */
export const DET_PACK_MODS = Object.freeze(pack.Mods.map((m) => Object.freeze({
  ...m,
  url: (name) => vendorFileUrl(DET_VENDOR, `${m.dir}/${m.aliases?.[name] ?? name}.png`),
})));
/** The mod's switch, read as the door reads it. */
export const detPackOn = () => modSetting(DET_VENDOR, 'Enabled') === true;
/** What the web does not carry: the count and the names, each with why (the Rust build reads them off the bundle). */
export const detNotShipped = () => pack.notShipped;
