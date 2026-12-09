// Tail of Argonia's door - the switch and the rows' settings off the mod-settings store; a change
// applies when the world next reads its fog table and far clip (the mod re-applies on its own LoadSettings).
import { modSetting } from '../systems/modSettings.js';
import { TAIL_OF_ARGONIA_VENDOR, readToaSettings, farClip, terrainDistance, fogRows, fogColour } from './tailOfArgonia.js';

export const tailOfArgoniaOn = (read = (k) => modSetting(TAIL_OF_ARGONIA_VENDOR, k)) => read('Enabled') === true;
export const toaSettings = (read = (k) => modSetting(TAIL_OF_ARGONIA_VENDOR, k)) => readToaSettings(read);
/** The world host's read: the far clip, the terrain distance, the fog table and the inside colour for where the player stands; null with the pack off. */
export function tailOfArgoniaRows(place, read = (k) => modSetting(TAIL_OF_ARGONIA_VENDOR, k)) {
  if (!tailOfArgoniaOn(read)) return null;
  const s = toaSettings(read);
  const clip = farClip(s, place.kind);
  return Object.freeze({ farClip: clip, terrainDistance: terrainDistance(s), fog: fogRows(s, clip), colour: fogColour(s, place) });
}
