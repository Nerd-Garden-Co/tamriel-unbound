// NEXUS (NX5) : DAGGERFALL EXPANDED TEXTURES' OWN MODELS, THROUGH THE VENDORED PREFAB DOOR - the ids the location overhauls
// lay (45011, 45047, 45052: the banners and tapestries of Orsinium and Ykalon) drawn from vendor/det/Models/ by NX4's door
// (world/vendoredPrefabs.js), the port's DET stand-ins (detStandIns.js) kept as each id's fallback. The pack's named
// pictures (`banner_11`, the palette swatch `palette_001_24`) are records of DET_PICTURE_ARCHIVE on the texture door, as
// the RMB Resource Pack's are of 10528; a picture named for a record (`10010_5-0`) is that record, served by the shipped
// subset (systems/detPack.js). Behind the mod's own switch (modSettings 'det', Enabled) and the town packs' load.

import { installVendoredPrefabs, vendoredPrefabsInstalled } from './vendoredPrefabs.js';
import { DET_MODELS, DET_TOWN_MODELS } from './detStandIns.js';
import { modSetting } from '../systems/modSettings.js';

export const DET_VENDOR = 'det';
/** DET's own named pictures as records of this archive (10000 + the Nexus id, as the RMB Resource Pack's 10528). */
export const DET_PICTURE_ARCHIVE = 10307;
/** The DET ids whose own mesh now answers before the port's stand-in: none yet - the three ids the overhauls lay have no
 *  stand-in, and the stood-in pieces (the timbers, the flues, the tapestries of the town packs) wait for a later lane. */
export const DET_RETIRED = Object.freeze(new Set());

/** The mod's switch: on until the player turns it off. */
export const detVendorOn = () => modSetting(DET_VENDOR, 'Enabled') === true;

let _ready = null;
/** The door over vendor/det/Models/index.json, once, behind `isOn` AND the mod's switch; answers the ids registered. */
export function installDetVendor(isOn = () => true) {
  if (_ready) return _ready;
  const gate = () => isOn() === true && detVendorOn();
  _ready = installVendoredPrefabs({
    vendor: DET_VENDOR, isOn: gate, retired: DET_RETIRED, pictureArchive: DET_PICTURE_ARCHIVE,
    fallback: (id) => DET_MODELS[id] ?? DET_TOWN_MODELS[id] ?? null,
  });
  return _ready;
}
/** The install's promise (0 before any install). */
export const detVendorReady = () => _ready ?? Promise.resolve(0);
/** What the door registered for DET. */
export const detVendorInstalled = () => vendoredPrefabsInstalled(DET_VENDOR);
/** Test seam. */
export function _resetDetVendor() { _ready = null; }
