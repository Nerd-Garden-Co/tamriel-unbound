// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - sailingAudio (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { audio, plainSourceGain } from '../../systems/audio.js';
import { getFloat } from '../../systems/settings/settings.js';

  // ── CSA-G: THE BOATS' SOUNDS on the port's one bus. The bus carries DaggerfallUnity.Settings.SoundVolume (systems/
  // audio.js _out), so a sound DFU plays through DaggerfallAudioSource (which multiplies it in) passes its volumeScale
  // alone, and a plain Unity AudioSource - which never reads it - passes its own volume over it (csaUnityGain). ──
  /** A plain AudioSource's gain as the bus must carry it: Unity's own, the bus's SoundVolume divided out. */
  const csaUnityGain = (v) => plainSourceGain(v, getFloat('Controls', 'SoundVolume', 0, 1));

  const csaClipKey = (name) => `come-sail-away/${name}`;

  /** DaggerfallAudioSource.PlayOneShot(soundIndex, spatialBlend, volumeScale): PlayOneShotWhenReady at volumeScale x
   *  SoundVolume - the bus's - from its AudioSource at Unity's fresh defaults (logarithmic, 1 to 500). */
  function csaDfOneShot(node, soundIndex, spatialBlend, volumeScale) {
    if (!node?.activeInHierarchy) return;
    if (spatialBlend > 0) audio.play3d(soundIndex, [...node.position], volumeScale, { refDistance: 1, maxDistance: 500, distanceModel: 'inverse' });
    else audio.playOneShot(soundIndex, volumeScale);
  }

  /** DaggerfallAudioSource.PlayClipAtPoint(soundIndex, position, volumeScale): AudioSource.PlayClipAtPoint at
   *  volumeScale x SoundVolume, its temporary source at Unity's defaults. */
  function csaDfClipAtPoint(soundIndex, position, volumeScale) {
    audio.play3d(soundIndex, [...position], volumeScale, { refDistance: 1, maxDistance: 500, distanceModel: 'inverse' });
  }

export { csaUnityGain, csaClipKey, csaDfOneShot, csaDfClipAtPoint };
