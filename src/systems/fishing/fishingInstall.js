// @ts-check
// M2-6: the install - the three rows' shelf, the lure's and the icons' archive (56791, the mod's own) on the texture door,
// the pictures and clips by URL for the host. The host (world.js, reported) owns the frame: it builds the terrains, reads
// the keys and the hands, runs fishingUpdate then the motor, plays the schedule, moves the fatigue and the items.
import { fishingOn, fishingCustomItemsForGroup, FISHING_VENDOR } from './fishingRows.js';
import { registerCustomItemsForGroup } from '../item/itemTemplates.js';
import { addVendorTextures } from '../textureReplacement.js';

export const LURE_ARCHIVE = 56791;
/** The lure sprite (record 0) and the three item icons (1 Old Rod, 2 Good Rod, 3 Fish Bait). */
export const LURE_RECORDS = Object.freeze([0, 1, 2, 3]);
export const FISHING_CLIPS = Object.freeze(['Dash', 'Reel', 'RodCast', 'Tug']);
// The bundler's own table of the pack's pictures, every folder deep: a `new URL(`...${name}.png`)` glob stops at one level, so the ten
// Animations/ rod frames were never shipped and the widget asked the server for `/assets/undefined` once each.
const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone
const TEXTURE_URLS = IN_BROWSER ? import.meta.glob('../../../vendor/fishing-framework/Textures/**/*.png', { eager: true, query: '?url', import: 'default' }) : null;
/** A glob table's address for a pack picture (`hookRodTexture`, `Animations/1-0`, `56791_0-0`), or null when the table holds none by that name. */
export const textureUrlIn = (table, name) => table[`../../../vendor/${FISHING_VENDOR}/Textures/${name}.png`] ?? null;
/** The served address of a pack picture, or null when the pack ships none by that name (node, with no bundler: the file on disk). */
export const fishingTextureUrl = (name) => (TEXTURE_URLS
  ? textureUrlIn(TEXTURE_URLS, name)
  : new URL(`../../../vendor/${FISHING_VENDOR}/Textures/${name}.png`, import.meta.url).href);
export const fishingSoundUrl = (name) => new URL(`../../../vendor/${FISHING_VENDOR}/Sound/${name}.ogg`, import.meta.url).href;

let _installed = false;
export function _resetFishingInstall() { _installed = false; }

/** Once: the shelf provider and the archive's four records (stand-ins: no TEXTURE.56791 exists), gated by the switch. */
export function installFishingFramework({ fetchBytes = null } = {}) {
  if (_installed) return 0;
  _installed = true;
  registerCustomItemsForGroup(fishingCustomItemsForGroup);
  const load = fetchBytes ?? (async (name) => { const url = fishingTextureUrl(name); if (!url) throw new Error(`${name}: not shipped`); const r = await fetch(url); if (!r.ok) throw new Error(`${name}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); });
  return addVendorTextures(LURE_RECORDS.map((record) => ({
    archive: LURE_ARCHIVE, record, frame: 0, fileName: `${LURE_ARCHIVE}_${record}-0`, standIn: true, lazy: true, gate: fishingOn,
    load: () => load(`${LURE_ARCHIVE}_${record}-0`),
  })));
}
