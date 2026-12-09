// @ts-check
// M2-2: Dramatic Deaths' two keys as ruleset rows. A slain foe's hold before its corpse
// changes when loot appears and how long a body stands in a doorway - every player in the room sees the same fall - so
// the switch and the knockback floor are G: the server's online, the shipped ruleset's offline, never a player row. The
// Rust twin declares the same keys (crates/tuo-characters/src/enemy/dramatic_death.rs).
export const DRAMATIC_DEATHS_TUNABLES = Object.freeze({
  'dramatic_deaths.enabled': 1,                       // 1 the hold runs, 0 a slain foe is a corpse at once (DFU's own)
  'dramatic_deaths.Main.MinimumKnockbackScale': 1.0,  // the mod's one slider, 0..2: the floor is 100 x this
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : DRAMATIC_DEATHS_TUNABLES[key];
  if (v === undefined) throw new Error(`dramatic deaths tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in DRAMATIC_DEATHS_TUNABLES)) throw new Error(`dramatic deaths tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
