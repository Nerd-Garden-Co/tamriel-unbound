// @ts-check
// MB-L4b: Monster University's keys as ruleset rows. The mod ships no modsettings; its nine feature
// classes are the port's own switches, and every one of them changes what an enemy sees, hears, knows, wears and
// casts - a balance change every player in the room feels - so they are G: the server's online, the shipped ruleset's
// offline, never a player row. `enabled` mirrors the pack's own switch (OFF, and it needs first-person-lighting on).
// The Rust twin declares the same keys (crates/tuo-characters/src/ai/mu/tunables.rs).
export const MU_TUNABLES = Object.freeze({
  'monster_university.enabled': 0,
  'monster_university.Features.Senses': 1,
  'monster_university.Features.Vision': 1,
  'monster_university.Features.Hearing': 1,
  'monster_university.Features.Stats': 1,
  'monster_university.Features.Skills': 1,
  'monster_university.Features.Equipment': 1,
  'monster_university.Features.Spells': 1,
  'monster_university.Features.Motor': 1,
  'monster_university.Features.Concealment': 1,
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : MU_TUNABLES[key];
  if (v === undefined) throw new Error(`monster university tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in MU_TUNABLES)) throw new Error(`monster university tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
/** A feature class, by the DLL's name for it. */
export const muFeature = (name, read = tune) => read(`monster_university.Features.${name}`) === 1;
