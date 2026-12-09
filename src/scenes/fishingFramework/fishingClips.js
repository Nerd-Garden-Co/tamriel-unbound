// @ts-check
// the mod's four Vorbis clips through the sound door - decoded once under a string key (audio.js
// registerSound, the MW-D40 door) and played by key as the mod's AudioSource plays its AudioClips: PlayOneShot for
// the cast, the tug and the dash, a looping voice for the reel while the right button holds the line.
import { FISHING_CLIPS, fishingSoundUrl } from '../../systems/fishing/fishingInstall.js';

export const clipKey = (name) => `ff:${name}`;

/**
 * @param {{ audio: { registerSound: (key: string, bytes: Uint8Array) => Promise<boolean>, playOneShot: (key: string, volume?: number) => any,
 *   loop: (key: string, volume?: number) => ({ stop: () => void, setVolume?: (v: number) => void } | null) },
 *   fetchBytes?: ((name: string) => Promise<Uint8Array>) | null }} deps
 */
export function createFishingClips({ audio, fetchBytes = null }) {
  const load = fetchBytes ?? (async (name) => {
    const r = await fetch(fishingSoundUrl(name));
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  /** name -> the decode's promise; a clip asked once, kept or refused for good */
  const asked = new Map();
  const kept = new Set();
  let reel = /** @type {{ stop: () => void } | null} */ (null);
  function ask(name) {
    if (!FISHING_CLIPS.includes(name)) return false;
    if (!asked.has(name)) {
      asked.set(name, load(name).then((b) => audio.registerSound(clipKey(name), b)).then((ok) => { if (ok) kept.add(name); return !!ok; }).catch(() => false));
    }
    return kept.has(name);
  }
  return {
    /** Every clip decoded ahead of the first cast, as the mod loads its four at start. */
    prefetch() { for (const n of FISHING_CLIPS) ask(n); return FISHING_CLIPS.length; },
    /** A one-shot by the law's clip name; a clip not yet decoded asks and plays nothing this time. */
    play(name, volume = 1) {
      if (!ask(name)) return false;
      audio.playOneShot(clipKey(name), volume);
      return true;
    },
    /** The reel's loop, started once while the line comes in and stopped when the button lets go. */
    reel(on, volume = 1) {
      if (!on) { if (reel) { reel.stop(); reel = null; return true; } return false; }
      if (reel || !ask('Reel')) return false;
      reel = audio.loop(clipKey('Reel'), volume);
      return !!reel;
    },
    reeling: () => !!reel,
    kept: (name) => kept.has(name),
    dispose() { if (reel) { reel.stop(); reel = null; } },
  };
}
