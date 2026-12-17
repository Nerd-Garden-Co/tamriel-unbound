// @ts-check
// SOUNDSCAPE: THE SOUNDSCAPE'S ONE DOOR over the world host's bag -
// scenes/soundscapeHost.js's three calls (frame on the exterior frame, stop on every modal one, scoreFrame in the music's
// chain), the horse heard (systems/horse/horseVoice.js) and the Audio tab's three Volume rows (systems/monsterVolume.js,
// systems/animalVolume.js). Held (`soundscape` on HELD_FEATURES), every call answers as the game did before the soundscape:
// no bed, no song held, DFU's two horse sounds, every volume 1 - and nothing is constructed, so no clip is fetched.
// world.js installs the host and gives it its three calls; player/mountRig.js the horse's voice and the hooves' loop.
import { isFeatureHeld } from '../../systems/heldFeatures.js';
import { createSoundscapeHost } from '../soundscapeHost.js';
import { createHorseVoice, installHorseSounds, hoofClipFor } from '../../systems/horse/horseVoice.js';
import { monsterVolume, companionVolume } from '../../systems/monsterVolume.js';
import { horseVolume, animalVolume } from '../../systems/animalVolume.js';

export const SOUNDSCAPE_ID = 'soundscape';

let _heldForTests = /** @type {boolean | null} */ (null);
/** A test's own seam: held or lifted whatever HELD_FEATURES says; null reads the list again. */
export function _setSoundscapeHeldForTests(held) { _heldForTests = held; }
export const soundscapeOn = () => !(_heldForTests ?? isFeatureHeld(SOUNDSCAPE_ID));

/** The withheld host: silent, holds no song, constructs nothing. */
const SILENT = Object.freeze({ frame() {}, stop() {}, scoreFrame: () => false, held: true });

/** The soundscape's host over the world's doors (createSoundscapeHost's deps), or the silent one while held. */
export function installSoundscape(deps) {
  return soundscapeOn() ? createSoundscapeHost(deps) : SILENT;
}

/** HORSE-VOICE: the voices over the rig's clock, or none - `update` answers no shot, `mount`/`hush` do nothing. */
const MUTE_HORSE = Object.freeze({ mount() {}, hush() {}, update: () => [], held: true });
export function installHorseVoice({ audio = null, rolls = Math.random, fetchBytes = null, now = null } = {}) {
  if (!soundscapeOn()) return MUTE_HORSE;
  if (audio) installHorseSounds(audio, { fetchBytes, now });
  return createHorseVoice({ rolls });
}
/** The riding loop's clip: the port's for the ground while live, DFU's own held (hoofClipFor's own fallback). */
export const ridingClipFor = (clip, kind, ready) => (soundscapeOn() ? hoofClipFor(clip, kind, ready) : hoofClipFor(clip, kind, () => false));

/** The Audio tab's rows, held: every volume is 1 (the rows are not drawn, the shelf is not read). */
export const soundscapeVolumes = () => (soundscapeOn()
  ? { monster: monsterVolume(), companion: companionVolume(), horse: horseVolume(), animal: animalVolume() }
  : { monster: 1, companion: 1, horse: 1, animal: 1 });
