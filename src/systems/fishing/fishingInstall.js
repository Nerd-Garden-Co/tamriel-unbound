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
export const fishingTextureUrl = (name) => new URL(`../../../vendor/${FISHING_VENDOR}/Textures/${name}.png`, import.meta.url).href;
export const fishingSoundUrl = (name) => new URL(`../../../vendor/${FISHING_VENDOR}/Sound/${name}.ogg`, import.meta.url).href;

let _installed = false;
export function _resetFishingInstall() { _installed = false; }

/** Once: the shelf provider and the archive's four records (stand-ins: no TEXTURE.56791 exists), gated by the switch. */
export function installFishingFramework({ fetchBytes = null } = {}) {
  if (_installed) return 0;
  _installed = true;
  registerCustomItemsForGroup(fishingCustomItemsForGroup);
  const load = fetchBytes ?? (async (name) => { const r = await fetch(fishingTextureUrl(name)); if (!r.ok) throw new Error(`${name}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); });
  return addVendorTextures(LURE_RECORDS.map((record) => ({
    archive: LURE_ARCHIVE, record, frame: 0, fileName: `${LURE_ARCHIVE}_${record}-0`, standIn: true, lazy: true, gate: fishingOn,
    load: () => load(`${LURE_ARCHIVE}_${record}-0`),
  })));
}
