// @ts-check
// Every number is G (the ruleset's): the five puzzles' numbers by the key the Rust
// registry declares (tuo-puzzles lib.rs `tunables()`, `puzzles.*`). The spec values stand as defaults; a number the
// spec never gives is marked. The two puzzles born in festivals.js keep `contests.bundle.festival.*`.
export const PUZZLE_TUNABLES = Object.freeze({
  'puzzles.ATTEMPTS_MAX': 3,
  // ── the Ninefold Knot ──
  'puzzles.knot.KNOTS': 9,
  'puzzles.knot.RING': 8,
  'puzzles.knot.WRONG_MAX': 3,
  'puzzles.knot.SHEOGORATH': 0.05,
  'puzzles.knot.FULL_MASSER_NEEDS_PRIEST': 1,
  'puzzles.knot.UNTIE_S': 3,                       // no spec value ("glows and unties itself after a few seconds")
  'puzzles.knot.WORDS_PER_PRINCE': 3,
  // ── the Razor's Ledger ──
  'puzzles.razor.FIGHTERS': 5,
  'puzzles.razor.CLUES': 11,
  'puzzles.razor.PHYSICAL': 2,
  'puzzles.razor.EQ_MAX': 5,                       // no spec value: plain "F is V" clues a draw may carry (the worked seed's count)
  'puzzles.razor.DRAW_TRIES': 16,                  // no spec value: draws before a seed is refused as non-unique
  'puzzles.razor.SABOTAGE_TARGETS': 1,
  // ── the Liminal Resonance ──
  'puzzles.resonance.STONES': 4,
  'puzzles.resonance.SOCKETS': 3,
  'puzzles.resonance.CREDIT_A': 10,                // no spec value ("containment credit A")
  'puzzles.resonance.CREDIT_PARTIAL': 5,           // no spec value ("two: partial credit")
  'puzzles.resonance.CREDIT_STEP': 1,              // no spec value ("a small containment credit")
  'puzzles.resonance.DAMAGE_D': 10,                // no spec value ("anchor damage D")
  'puzzles.resonance.CARRY_TWO': 1,
  'puzzles.resonance.READ_COOLDOWN_S': 10,         // no spec value ("a second chance after a cooldown")
  // ── the Serpent's Hour ──
  'puzzles.serpent.PLAQUES': 13,
  'puzzles.serpent.SOCKETS': 12,
  'puzzles.serpent.DUSK_WINDOW_MIN': 30,           // no spec value
  'puzzles.serpent.DAWN_WINDOW_MIN': 30,           // no spec value
  // ── the Weight of Oaths ──
  'puzzles.oaths.STONES': 8,
  'puzzles.oaths.PER_SIDE': 4,
  'puzzles.oaths.PICK': 2,
  'puzzles.oaths.WEIGHT_MIN': 1,                   // no spec value: the worked seed's range
  'puzzles.oaths.WEIGHT_MAX': 5,
  'puzzles.oaths.DRAW_TRIES': 64,                  // no spec value: weight draws before a seed is refused
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. @param {string} key */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : PUZZLE_TUNABLES[key];
  if (v === undefined) throw new Error(`puzzle tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in PUZZLE_TUNABLES)) throw new Error(`puzzle tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
