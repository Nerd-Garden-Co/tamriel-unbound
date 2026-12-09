// M2-4: the vendored Seasons of the Iliac Bay 1.2 pack as a source for the seasons texture door -
// vendor/seasons-iliac-bay/Textures/<Folder>/<Name>.png, the 372 seasonal nature flats the mod's manifest names,
// served through Vite's glob in the browser and through a disk table in node (tests, pins). The door
// (seasonsIliacBayAssets.js) reads them after the player's own bundle and loose folders: a picked copy of the mod is
// the player's explicit word, the shipped pack the default every install has.
export const SEASONS_PACK_GLOB_PREFIX = '../../vendor/seasons-iliac-bay/Textures/';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone
const TEXTURE_FILES = IN_BROWSER
  ? import.meta.glob('../../vendor/seasons-iliac-bay/Textures/*/*.png', { eager: true, query: '?url', import: 'default' })
  : {};

/** The URL glob's value is the served address; a loader fetches it to bytes (the door decodes PNG bytes). */
const fetchBytes = (url) => async () => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};

/**
 * The pack's files as the door keys them: `<Folder>/<Name>.png` (the manifest's folder and stem) -> a loader to
 * bytes. Pure over the table (`files` maps a glob path, or any path ending in `Textures/<Folder>/<Name>.png`, to a
 * URL or a loader); a path with no folder under Textures/ is not the pack's shape and is left out.
 * @param {Record<string, any>} files
 * @returns {Map<string, () => Promise<Uint8Array>>}
 */
export function packSeasonsFiles(files = TEXTURE_FILES, toLoad = (v) => (typeof v === 'function' ? v : fetchBytes(v))) {
  const out = new Map();
  for (const [path, v] of Object.entries(files)) {
    const m = /\/Textures\/([^/]+)\/([^/]+\.png)$/i.exec(path.replace(/\\/g, '/'));
    if (!m) continue;
    out.set(`${m[1]}/${m[2]}`, toLoad(v));
  }
  return new Map([...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** The shipped table (empty outside the browser). */
export const shippedSeasonsFiles = () => TEXTURE_FILES;
