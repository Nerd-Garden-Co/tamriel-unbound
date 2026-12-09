// @ts-check
// M2-6 (MODS2-PLAN row M2-6): THE MOD'S OWN TENT. Climates & Calories deploys a camp as Daggerfall's model
// 41606 and ships `Models/41606.prefab` over `blb_tent.fbx` for DFU's mesh replacement to draw in its place; the port
// drew the classic record. The prefab is vendored as data (tools/climatesCaloriesExtract.mjs -> vendor/climates-calories/
// Models/) and answers the camps' `getGpuMesh(TENT_MODEL)` through the vendored-prefab door, its two submeshes on the
// classic records the mod's materials name (50_7 the canvas, 67_10 the pole - the records SURV-TENT already reskins).
// Behind the arc's switch; the classic model stands while it is off or the mesh will not come.
import { installVendoredPrefabs, vendoredPrefabsInstalled } from '../../world/vendoredPrefabs.js';
import { survivalOn } from './switch.js';

export const TENT_VENDOR = 'climates-calories';

let _ready = null;
/** The door over vendor/climates-calories/Models/index.json, once; answers the ids registered (one: 41606). */
export function installSurvivalTent(isOn = survivalOn) {
  if (_ready) return _ready;
  const gate = /** @type {() => true} */ (/** @type {unknown} */ (() => isOn() === true));   // the door's default `() => true` narrows the type
  _ready = installVendoredPrefabs({ vendor: TENT_VENDOR, isOn: gate, retired: new Set([41606]) });
  return _ready;
}
export const survivalTentReady = () => _ready ?? Promise.resolve(0);
export const survivalTentInstalled = () => vendoredPrefabsInstalled(TENT_VENDOR);
/** Test seam. */
export function _resetSurvivalTent() { _ready = null; }
