// Monster University's three random laws draw from UnityEngine.Random, which is the engine's shared stream and
// replays nothing. The port gives each walk its own seeded stream so a pinned dump is reproducible, exactly as the
// dungeon-traps law does; the mod's own draw ORDER and bounds are kept, only the generator beneath them is ours.

/** xorshift32 over a non-zero seed - the port's own stream, not DFRandom's (nothing here is a classic roll). */
export function muStream(seed = 1) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/** UnityEngine.Random.Range(float, float): inclusive of min, exclusive of max in practice. */
export const rangeF = (next, min, max) => min + next() * (max - min);
/** UnityEngine.Random.Range(int, int): min inclusive, max exclusive. */
export const rangeI = (next, min, max) => min + Math.floor(next() * (max - min));
