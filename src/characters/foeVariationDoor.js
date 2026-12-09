// MB-F: Varied Enemy Appearances' door - the mod's switch and settings as the hosts read them off the
// mod-settings store (once per boot: the mod applies a change to enemies created after it), and the one call a foe
// host makes at a mint. The law is characters/foeVariation.js, import-free of the store so the pins can run it.
import { modSetting } from '../systems/modSettings.js';
import { VARIED_VENDOR, readVariedSettings, variesEnemies, seedOf, enemyVariation } from './foeVariation.js';

/** The mod's switch, read live. */
export const variedAppearancesOn = (read = (k) => modSetting(VARIED_VENDOR, k)) => read('Enabled') === true;
let _settings = null;
/** The settings as the hosts read them, once per boot (the mod applies a change to enemies created after it). */
export function variedSettings() { return _settings ?? (_settings = readVariedSettings((k) => modSetting(VARIED_VENDOR, k))); }
export function _resetVariedSettingsForTests() { _settings = null; }
/**
 * The host's one call at a foe's mint: its variation, or null where the mod is off or varies nothing. `foeFacts` =
 * { enemyId, affinity, maleTexture } off ENEMY_BASICS; `loadId` the foe's stable id (the save's, where it has one).
 */
export function foeVariationFor(loadId, foeFacts, { on = variedAppearancesOn(), settings = variedSettings(), fallback = () => Math.floor(Math.random() * 4294967296) } = {}) {
  if (!on || !variesEnemies(settings)) return null;
  const seed = loadId ? seedOf(loadId) : fallback();
  return enemyVariation(seed, foeFacts, settings);
}
/** The host's per-frame size: the record's size under this one's width and height. */
export const variedSize = (v, size) => (v && v.resized ? { w: size.w * v.scale[0], h: size.h * v.scale[1] } : size);
