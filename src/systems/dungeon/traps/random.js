// Dungeon Traps (GoatBoy-11) - the mod draws System.Random(seed) everywhere a dungeon's traps are decided
// (TrapRules.PickSites, PlaceTraps' `seed ^ 0x5eed`, each trap's own `new Random(seed)`), so the same dungeon is laid
// the same every visit. .NET's generator is not the port's; the port draws its seeded stream (mulberry32) from the same
// seeds, so a dungeon replays the same here too - only not the same layout as under DFU. Recorded in the design notes.
import { seededRng } from '../../wind/wind.js';
import { hash32 } from '../../../world/spawnedDungeons.js';

export const TRAPS_SALT = 0x7472;
/** System.Random(seed): Next(n), Next(lo, hi), NextDouble() and Next() over the seeded stream. */
export function randomOf(seed) {
  const draw = seededRng(hash32(TRAPS_SALT, seed >>> 0));
  const r = {
    nextDouble: () => draw(),
    /** Random.Next(max): [0, max). */
    next: (max = 0x7fffffff) => (max <= 0 ? 0 : Math.floor(draw() * max)),
    /** Random.Next(lo, hi): [lo, hi). */
    range: (lo, hi) => (hi <= lo ? lo : lo + Math.floor(draw() * (hi - lo))),
  };
  return r;
}

/** UnityEngine.Random.Range(1, 101): a d100 off a unit draw. */
export const d100 = (unit) => 1 + Math.floor(clampUnit(unit) * 100);
const clampUnit = (u) => (u >= 1 ? 0.999999999 : u < 0 ? 0 : u);

/** Fisher-Yates as the mod shuffles every candidate list: `for i = n-1..1: j = rng.Next(i+1); swap`. */
export function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rng.next(i + 1);
    const t = list[i]; list[i] = list[j]; list[j] = t;
  }
  return list;
}
