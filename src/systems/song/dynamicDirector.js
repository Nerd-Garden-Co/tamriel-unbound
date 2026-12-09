// Dynamic Music / Dynamic Ambience's player over the folder door (packPlaylists.js) - the
// folder the state names, a track drawn from it (never the same twice running while the folder has two), the next
// when one ends, silence when no folder holds. Two of these run: the ambience bed under the music and the music lane
// itself (the classic song held while a pack track stands).
import { folderFor } from './packPlaylists.js';

export function createDynamicDirector(door, { random = Math.random } = {}) {
  let folder = null;
  let track = null;
  const draw = (name, avoid) => {
    const tracks = door.folders.get(name) ?? [];
    if (!tracks.length) return null;
    if (tracks.length === 1) return tracks[0];
    const pool = avoid ? tracks.filter((t) => t !== avoid) : tracks;
    return pool[Math.floor(random() * pool.length)] ?? null;
  };
  return {
    get folder() { return folder; },
    get track() { return track; },
    /** One frame: `{ folder, track, changed }` - `changed` when a new track is to start (or the lane to fall silent). */
    update(state, { ended = false } = {}) {
      const next = folderFor(door, state);
      let changed = false;
      if (next !== folder) {
        folder = next;
        track = next ? draw(next, null) : null;
        changed = true;
      } else if (ended && folder) {
        track = draw(folder, track);
        changed = true;
      }
      return { folder, track, changed };
    },
  };
}
