// M2-2: Killer Instincts' door - the switch and the maneuver keys off the ruleset rows
// (killerInstinctsTunables.js: G), the two dust keys off the mod-settings store (P), read when a foe is minted (the
// mod's LoadSettings fills DynamicEnemies once and every motor reads the instance).
import { modSetting, isModHeld } from '../../systems/modSettings.js';
import { KILLER_INSTINCTS_VENDOR, readKiSettings } from './killerInstincts.js';
import { KILLER_INSTINCTS_FLAGS, tune } from './killerInstinctsTunables.js';

export const killerInstinctsOn = (read = tune) => !isModHeld(KILLER_INSTINCTS_VENDOR) && read('killer_instincts.enabled') === 1;
/** The mod's key -> its value: a Particles.* key the player's, any other the ruleset's (a flag row as a boolean). */
export const kiRead = (read = tune) => (k) => {
  if (k.startsWith('Particles.')) return modSetting(KILLER_INSTINCTS_VENDOR, k);
  const v = read(`killer_instincts.${k}`);
  return KILLER_INSTINCTS_FLAGS.includes(k) ? v === 1 : v;
};
let _settings = null;
export function killerInstinctsSettings(read = kiRead()) {
  if (!_settings) _settings = readKiSettings(read);
  return _settings;
}
export const resetKillerInstinctsSettings = () => { _settings = null; };
/** The dust puff's record: the pack's TEXTURE.112398 frames 0-7 through the texture door, one shot at `fps`. */
export const dustRecord = (dust) => ({ archive: dust.archive, record: 0, frames: 8, fps: dust.fps, scale: dust.scale, at: dust.at, faceY: true, oneShot: true });
