// @ts-check
// ER-0: the seeded stream both trees implement (FNV-1a over a key, mulberry32 after it) so a horse's seen ranges and
// the simulator's draws replay exactly in the Rust twin.

/** @param {string} s */
export function fnv1a32(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** @param {number} seed */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stream keyed by words: `stream('horse-1', 'stamina')`. @param {...string} words */
export const stream = (...words) => mulberry32(fnv1a32(words.join('|')));
