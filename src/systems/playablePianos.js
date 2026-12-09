// MB-A: John Locke's Playable Pianos (Nexus 478) - the pipe organ model (41120, the one the mod calls a
// piano) answers a click with the next note of an eight-note scale, up then down, one counter shared by every organ
// in the world and never reset (PlayablePianos.cs, verbatim). The eight notes are the pack's own clips
// (vendor/playable-pianos/Sound/piano_<n>.ogg, the bundle's AudioClips remuxed); the click is the hosts' activation
// ray (RegisterCustomActivation's default reach).
import { modSetting, isModHeld } from './modSettings.js';

export const PACK = 'playable-pianos';
export const PIANO_MODEL_ID = 41120;
export const PIANO_NOTES = 8;
/** The counter's last step before `> 14` wraps it to 0 - so the bottom note sounds twice at the turn (the mod's own). */
export const PIANO_SCALE_TOP = 14;
/** RegisterCustomActivation(mod, 41120, PianoClicked): the default activation distance. */
export const PIANO_REACH = 3.2;
export const pianoClipKey = (note) => `piano:${note}`;
export const isPianoModel = (modelId) => modelId === PIANO_MODEL_ID;
export const pianosOn = () => !isModHeld(PACK) && modSetting(PACK, 'Enabled') === true;

/** PianoClicked's arithmetic: the note for `counter` and the counter after the click. */
export function pianoNoteAt(counter) {
  const c = counter > PIANO_SCALE_TOP ? 0 : Math.max(0, Math.trunc(counter));
  return { note: c > PIANO_NOTES - 1 ? PIANO_SCALE_TOP - c : c, next: c + 1 };
}

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone
const CLIP_URLS = IN_BROWSER ? import.meta.glob('../../vendor/playable-pianos/Sound/*.ogg', { eager: true, query: '?url', import: 'default' }) : {};
async function fetchClip(note) {
  const url = CLIP_URLS[`../../vendor/playable-pianos/Sound/piano_${note}.ogg`];
  if (!url) return null;
  const r = await fetch(url);
  return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
}

/**
 * The mod's one DaggerfallAudioSource over `engine` (systems/audio.js): `click()` plays the scale's next note on it,
 * cutting the note still sounding as `AudioSource.clip = ...; Play()` does. DEPARTURE, recorded: the mod parks its
 * source at the scene origin and never moves it (a 3D source, so the notes faded with the distance from (0,0,0)) -
 * the port plays them flat, where the player clicking the organ stands.
 */
export function createPianoPlayer(engine, { fetch = fetchClip } = {}) {
  const source = engine.source();
  let counter = 0;
  let loading = null;
  return {
    get counter() { return counter; },
    load() {
      loading ??= Promise.all(Array.from({ length: PIANO_NOTES }, async (_, n) => {
        try { const bytes = await fetch(n); if (bytes) await engine.registerSound(pianoClipKey(n), bytes); } catch { /* a missing note plays nothing */ }
      }));
      return loading;
    },
    click() {
      const { note, next } = pianoNoteAt(counter);
      counter = next;
      source.stop();
      return { note, played: source.playOneShot(pianoClipKey(note)) !== undefined };
    },
    dispose() { source.dispose?.(); },
  };
}
