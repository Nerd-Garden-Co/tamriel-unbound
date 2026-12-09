// @ts-check
// DIEP - Rosy's Resources 1.1 on the vendored-prefab door - its 71 prefabs drawn
// from their own meshes wherever a layout (Rosy's Residences), the decorator or a Raven Wright record places them,
// its archive-56790 flats through the loose texture door (a `<archive>_<record>-<frame>.png` under Textures/ registers
// itself), and the assembly's three activations restated as data (vendor/rosys-resources/il/, CustomBedActivator):
// a bed rests, the organ plays its clip, the two cell doors step to their markers. The pack's switch is a G key
// (furniture every player in a room sees is the ruleset's), read off a tunable row over the pack's
// shipped default, never a player's stored value.
import { installVendoredPrefabs, vendoredPrefabsInstalled } from './vendoredPrefabs.js';

export const ROSYS_VENDOR = 'rosys-resources';
/** The pack's own named pictures (`69420`, `5-1B`) as records of this archive: 10000 + the Nexus id. */
export const ROSYS_PICTURE_ARCHIVE = 11053;
/** The pack's own flat archive (the 56790_<record>-<frame> pictures the Residences layouts stand). */
export const ROSYS_FLAT_ARCHIVE = 56790;
/** Daggerfall's three beds re-meshed in six cloths: 42069 + 3 x cloth + bed. */
export const ROSYS_BED_FIRST = 42069;
export const ROSYS_BED_LAST = 42086;
export const ROSYS_BED_CLOTHS = Object.freeze(['blue', 'brown', 'green', 'orange', 'purple', 'yellow']);
export const ROSYS_BED_MODELS = Object.freeze(Array.from({ length: ROSYS_BED_LAST - ROSYS_BED_FIRST + 1 }, (_, i) => ROSYS_BED_FIRST + i));
/** Every model the assembly rests the player on (CustomBedActivator::Start): the classic beds and the recolours. */
export const ROSYS_SLEEP_MODELS = Object.freeze([41000, 41001, 41002, ...ROSYS_BED_MODELS]);
/** The organ (classic 41120, the model playable-pianos also plays) and the two cell doors. */
export const ROSYS_ORGAN_MODEL = 41120;
export const ROSYS_CELL_IN = 69471;
export const ROSYS_CELL_OUT = 69472;
/** RegisterCustomActivation's reach for every one of them. */
export const ROSYS_ACTIVATE_REACH = 3.2;
/** The TEXTURE.199 marker each cell door steps to (EnterActivator 13, ExitActivator 14). */
export const ROSYS_CELL_MARKERS = Object.freeze({ in: 13, out: 14 });
/** The organ's line and clip (OrganActivator: "You play a tune." for 5 s; the clip at half the sound volume). */
export const ROSYS_ORGAN_LINE = 'You play a tune.';
export const ROSYS_ORGAN_LINE_SECONDS = 5;
export const ROSYS_ORGAN_VOLUME = 0.5;
export const ROSYS_ORGAN_CLIP = 'Sound/Organ.ogg';
/** FlowerDeActivator: the DET pieces hidden while the player is inside, and the chimneys it nudges up - a Unity scene
 *  fix the port's interiors never need (the pieces are a street's; recorded, not ported). */
export const ROSYS_HIDDEN_INDOORS = Object.freeze([45084, 45116, 45117, 45086, 45120, 45122, 45076, 45077]);
export const ROSYS_CHIMNEYS = Object.freeze([41116, 41117]);
/** The ruleset row the switch reads (a tuo_tunables key, twinned in crates/tuo-world/src/standins/rosys.rs). */
export const ROSYS_RULESET_KEY = 'rosys.resources.enabled';
export const ROSYS_SHIPPED_ON = true;

/** A recoloured bed's classic bed and cloth, or null for any other model. */
export function rosysBedOf(modelId) {
  if (!Number.isSafeInteger(modelId) || modelId < ROSYS_BED_FIRST || modelId > ROSYS_BED_LAST) return null;
  const k = modelId - ROSYS_BED_FIRST;
  return { bed: 41000 + (k % 3), cloth: ROSYS_BED_CLOTHS[Math.floor(k / 3)] };
}
/** The activation a model carries - `sleep` | `organ` | `cellIn` | `cellOut` - or null. */
export function rosysActivationOf(modelId) {
  if (ROSYS_SLEEP_MODELS.includes(modelId)) return 'sleep';
  if (modelId === ROSYS_ORGAN_MODEL) return 'organ';
  if (modelId === ROSYS_CELL_IN) return 'cellIn';
  if (modelId === ROSYS_CELL_OUT) return 'cellOut';
  return null;
}
/** The marker a cell door steps to: `{ archive: 199, record }` for the two doors, null for anything else. */
export function rosysCellMarkerOf(modelId) {
  const act = rosysActivationOf(modelId);
  return act === 'cellIn' ? { archive: 199, record: ROSYS_CELL_MARKERS.in } : act === 'cellOut' ? { archive: 199, record: ROSYS_CELL_MARKERS.out } : null;
}
/** Whether a DET piece is hidden while inside (FlowerDeActivator::IsTargetModel). */
export const rosysHiddenIndoors = (modelId) => ROSYS_HIDDEN_INDOORS.includes(modelId);

/**
 * The pack's switch: the ruleset row where it carries one, else the pack's shipped default - never a
 * player's stored value.
 * @param {{ruleset?: (key: string) => (boolean|number|undefined|null), shipped?: boolean}} doors
 */
export function rosysResourcesOn({ ruleset = () => undefined, shipped = ROSYS_SHIPPED_ON } = {}) {
  const row = ruleset(ROSYS_RULESET_KEY);
  return row == null ? !!shipped : !!row;
}

/** The five ids the port already stands in (world/townStandIns.js ROSYS_PIECES: three small hangings, two rugs): the
 *  pack's own mesh answers first, the stand-in stays the fallback (`fallback` is the install site's door to them). */
export const ROSYS_STAND_IN_IDS = Object.freeze(new Set([69467, 69468, 69469, 69471, 69472]));

/** The pack on the door, once per boot: every id its index names, each mesh fetched on its first ask. */
export async function installRosysResources({ isOn = () => rosysResourcesOn(), fallback = () => null, load = null, log = console } = {}) {
  if (vendoredPrefabsInstalled(ROSYS_VENDOR)) return vendoredPrefabsInstalled(ROSYS_VENDOR)?.ids.length ?? 0;
  return installVendoredPrefabs({ vendor: ROSYS_VENDOR, isOn, fallback, retired: ROSYS_STAND_IN_IDS, load, pictureArchive: ROSYS_PICTURE_ARCHIVE, log });
}
