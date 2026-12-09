// THE ONE MOTION GATE (FEEL-GUIDE 7 "Reduced motion", 4.5): every layer that moves or flashes the screen asks here, so
// one switch stills them all at once - a layer that read the pref on its own was the gap a comfort setting falls through.
// Reduced motion is the player's row where they set it, else the system's prefers-reduced-motion - the player's own choice
// beats the system's default either way (the system's word stays systems/hitFlash.js's: hitFlash.js is on the boot path
// and must import nothing, so this file reads it rather than it reading this one).
import { getString, isOverridden } from './settings/settings.js';
import { prefersReducedMotion } from './hitFlash.js';

export const MOTION_SECTION = 'Accessibility';
export const MOTION_KEYS = Object.freeze({ reduced: 'ReducedMotion', photosensitive: 'Photosensitive' });
/** Until the rows are declared the gate stands open, as their defaults say. */
export const MOTION_DEFAULTS = Object.freeze({ ReducedMotion: false, Photosensitive: false });
/** A full-screen flash's alpha at most under reduced motion; photosensitivity takes it to none. */
export const REDUCED_FLASH_ALPHA = 0.15;
export const REDUCED_HITSTOP_SCALE = 0.5;

/** A row as the player set it: true, false, or null where it is unset (blank). */
const rowSet = (key) => {
  if (!isOverridden(MOTION_SECTION, key)) return null;
  const raw = getString(MOTION_SECTION, key).trim().toLowerCase();
  return raw === '' ? null : raw === 'true';
};

export const reducedMotionRow = () => rowSet(MOTION_KEYS.reduced) ?? MOTION_DEFAULTS.ReducedMotion;
export const photosensitiveRow = () => rowSet(MOTION_KEYS.photosensitive) ?? MOTION_DEFAULTS.Photosensitive;
/** The player's row where set, else the system's own setting (read at most once a second). */
export const reducedMotion = (nowMs = Date.now()) => rowSet(MOTION_KEYS.reduced) ?? prefersReducedMotion(nowMs);

/** Each layer's answer under the two switches. `shake`, `bob`, `kick` and `recoil` multiply a layer's motion; the
 *  booleans say whether a layer runs at all; `hudFlicker` false asks the HUD for its steady vignette instead. */
export function motionLaw(reduced, photosensitive) {
  const still = !!reduced, calm = !!photosensitive;
  return GATES[(still ? 1 : 0) + (calm ? 2 : 0)];
}
const gate = (still, calm) => Object.freeze({
  reduced: still,
  photosensitive: calm,
  shake: still ? 0 : 1,
  bob: still ? 0 : 1,
  kick: still ? 0 : 1,
  recoil: still ? 0 : 1,
  sprintFov: !still,
  deckPitch: !still,
  inertia: !still,
  flashAlphaMax: calm ? 0 : still ? REDUCED_FLASH_ALPHA : 1,
  hitstopScale: still ? REDUCED_HITSTOP_SCALE : 1,
  bleedDrip: !still && !calm,
  hudFlicker: !calm,
});
const GATES = Object.freeze([gate(false, false), gate(true, false), gate(false, true), gate(true, true)]);

/** The gate now: one frozen answer per combination, so a frame reads it without allocating. */
export const motionGate = (nowMs = Date.now()) => motionLaw(reducedMotion(nowMs), photosensitiveRow());
