// @ts-check
// MB-G (ASSET RULE): THE TWO GUILD SIGNS, STOOD IN WITH DAGGERFALL'S OWN SIGNBOARD.
//
// Both mods place a model id ARCH3D has no record of - 46000 over the Red Lantern's bawdy house, 46001 over the Bards
// Guild hall - and ship the mesh as a `.fbx` compiled into their bundle. The port reads no Unity mesh and creates no
// art, so each id is an ALIAS of the classic signboard the game already hangs over its shops: model 43701, whose three
// sub-meshes are the bracket and post of TEXTURE.067 (records 14 and 13 - the two records each mod replaces anyway)
// and ONE sign face, record 1 of TEXTURE.333. The alias swaps that face for the pack's own sign picture and leaves
// the ironwork classic, so the hall is told from its street by the mod's own art on the game's own board.
//
// The pack's pictures are records of its own archive, as every vendored pack's are (world/vendoredPrefabs.js,
// tuo-world standins::vendored): 10000 + the mod's Nexus id, record 0 the sign.

import { registerModelAlias } from './customModels.js';

/** ARCH3D 43701 - the classic signboard: `67_14` bracket, `333_1` face, `67_13` post. */
export const CLASSIC_SIGNBOARD = 43701;
/** The sub-mesh the sign face is drawn on. */
export const SIGN_FACE = '333_1';

/** The two signs: the model id the mod's own block places, and the archive its picture is record 0 of. */
export const PACK_SIGNS = Object.freeze({
  'red-lantern-guild': { modelId: 46000, pictureArchive: 10483, picture: 'RedLantSign' },
  'bards-and-balladeers': { modelId: 46001, pictureArchive: 10561, picture: 'BardSign' },
});

/** The alias a pack's sign stands as - `{ model, remap }`, the shape `customAliasFor` answers. */
export const packSignAlias = (sign) => ({ model: CLASSIC_SIGNBOARD, remap: { [SIGN_FACE]: [sign.pictureArchive, 0] } });

/** Every pack sign on the model door behind its own switch. Answers how many stood.
 *  @param {(pack: string) => boolean} isOn */
export function installPackSigns(isOn = (/** @type {string} */ _pack) => true) {
  let n = 0;
  for (const [pack, sign] of Object.entries(PACK_SIGNS)) {
    registerModelAlias(sign.modelId, packSignAlias(sign), () => isOn(pack));
    n++;
  }
  return n;
}
