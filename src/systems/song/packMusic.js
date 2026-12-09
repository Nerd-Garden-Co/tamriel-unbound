// the dynamic ambience and music CONSUMER - the packs on (vendor/dynamic-ambience-beds,
// vendor/arena-451mix) read through the folder door, two players over the director's state each frame: the ambience
// bed on the sound bus under whatever music plays (numidium3rd's Dynamic Ambience: "separate from any music"), and
// the music lane, where a pack track takes the song's place through the music service (its fades and switch) and the
// classic song comes back when no folder holds. createMusicDirector (scenes/shared.js) calls `frame` with the merged
// context it already builds; nothing else changes in the hosts.
import { playlistDoor, AMBIENCE_ROOT, MUSIC_ROOT } from './packPlaylists.js';
import { dynamicState } from './dynamicState.js';
import { createDynamicDirector } from './dynamicDirector.js';
import { packSoundFiles } from '../packDoors.js';
import { PACK_VENDORS, modSetting, isModHeld } from '../modSettings.js';
import { audio as defaultAudio } from '../audio.js';
import { music as defaultMusic } from '../music.js';

export const bedClipKey = (vendor, rel) => `bed:${vendor}:${rel}`;
export const trackSongName = (vendor, rel) => `pack:${vendor}:${rel}`;

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the globs are the bundler's alone
const TRACK_FILES = IN_BROWSER ? import.meta.glob(['../../../vendor/*/Sound/DynAmbience/*/*.ogg', '../../../vendor/*/Sound/DynMusic/*/*.ogg'], { query: '?url', import: 'default' }) : {};
const RULE_FILES = IN_BROWSER ? import.meta.glob(['../../../vendor/*/Sound/DynAmbience/Playlists/*.json', '../../../vendor/*/Sound/DynMusic/UserDefined.txt'], { eager: true, query: '?raw', import: 'default' }) : {};
const packOn = (vendor) => !isModHeld(vendor) && modSetting(vendor, 'Enabled') === true;

/** One door a root over every vendor named, vendor order: the rules in file order across the vendors (a later vendor's
 *  after an earlier's), the folders joined (`rel` tagged with its vendor), so two packs may feed one lane. */
export function packDoors(vendors, { tracks = TRACK_FILES, rules = RULE_FILES } = {}) {
  const readText = (vendor) => (rel) => {
    const raw = Object.entries(rules).find(([p]) => p.endsWith(`/vendor/${vendor}/Sound/${rel}`))?.[1] ?? null;
    if (raw == null) return null;
    if (/\.json$/i.test(rel)) { try { return JSON.parse(raw); } catch { return null; } }
    return raw;
  };
  const out = {};
  for (const root of [AMBIENCE_ROOT, MUSIC_ROOT]) {
    const joined = { rules: [], refused: [], folders: new Map(), ruleFiles: [], vendorOf: new Map() };
    for (const vendor of [...vendors].sort()) {
      const files = { ...tracks, ...rules };
      const rels = packSoundFiles([vendor], files).map((f) => f.rel);
      const d = playlistDoor(rels, root, readText(vendor));
      joined.rules.push(...d.rules);
      joined.refused.push(...d.refused.map((r) => ({ ...r, vendor })));
      joined.ruleFiles.push(...d.ruleFiles.map((f) => `${vendor}:${f}`));
      for (const [name, list] of d.folders) {
        if (!joined.folders.has(name)) joined.folders.set(name, []);
        for (const rel of list) { joined.folders.get(name).push(rel); joined.vendorOf.set(rel, vendor); }
      }
    }
    joined.rules = Object.freeze(joined.rules);
    out[root] = joined;
  }
  return { ambience: out[AMBIENCE_ROOT], music: out[MUSIC_ROOT] };
}

async function fetchTrack(vendor, rel, tracks = TRACK_FILES) {
  const path = Object.keys(tracks).find((p) => p.endsWith(`/vendor/${vendor}/Sound/${rel}`));
  if (!path) return null;
  const r = await fetch(await tracks[path]());
  return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
}

/**
 * The consumer over `doors` (packDoors), `engine` (systems/audio.js) and `music` (systems/music.js).
 * `frame(ctx)` takes the director's merged context and answers `{ bed, song, holds }` - `holds` while a pack track
 * stands in the music lane (the SongManager's play is skipped and the classic song forced back when it drops).
 */
export function createPackMusic(doors, { engine = defaultAudio, music = defaultMusic, random = Math.random, fetch = fetchTrack } = {}) {
  const bedDirector = createDynamicDirector(doors.ambience, { random });
  const songDirector = createDynamicDirector(doors.music, { random });
  const bed = engine.source();
  let bedRel = null;       // the bed track named, sounding or still loading
  let bedStarted = false;  // its clip has started, so an idle source means it played out
  let bedLoad = null;
  let song = null;
  const startBed = (rel) => {
    bed.stop();
    bedRel = rel;
    bedStarted = false;
    if (!rel) return;
    const vendor = doors.ambience.vendorOf.get(rel);
    const key = bedClipKey(vendor, rel);
    if (bed.playOneShot(key) !== undefined) { bedStarted = true; return; }
    bedLoad = (async () => {
      try {
        const bytes = await fetch(vendor, rel);
        if (bytes && await engine.registerSound(key, bytes) && bedRel === rel && bed.playOneShot(key) !== undefined) bedStarted = true;
      } catch { /* a track that will not load is silence until the next */ }
    })();
  };
  const startSong = (rel) => {
    song = rel;
    if (!rel) { music.releaseTrack(); return; }
    const vendor = doors.music.vendorOf.get(rel);
    const name = trackSongName(vendor, rel);
    music.registerTrack(name, () => fetch(vendor, rel));
    music.playSong(name);
  };
  return {
    get bed() { return bedRel; },
    get song() { return song; },
    get loading() { return bedLoad; },
    frame(ctx) {
      const state = dynamicState(ctx);
      const b = bedDirector.update(state, { ended: bedStarted && !bed.isPlaying });
      if (b.changed) startBed(b.track);
      const s = songDirector.update(state, { ended: song !== null && !music.playing });
      if (s.changed) startSong(s.track);
      return { bed: bedRel, song, holds: song !== null };
    },
    dispose() { bed.dispose?.(); startSong(null); },
  };
}

let _boot = null;
/** The packs on, read once at the first director; null when no pack ships a playlist. */
export function packMusicBoot({ vendors = PACK_VENDORS.filter(packOn), tracks = TRACK_FILES, rules = RULE_FILES, ...rest } = {}) {
  if (_boot !== null) return _boot || null;
  const doors = packDoors(vendors, { tracks, rules });
  _boot = doors.ambience.rules.length || doors.music.rules.length ? createPackMusic(doors, { fetch: (v, r) => fetchTrack(v, r, tracks), ...rest }) : false;
  return _boot || null;
}
/** Test seam. */
export function _resetPackMusic() { _boot = null; }
