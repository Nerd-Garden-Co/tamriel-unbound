// @ts-check
// M2-9: Paints And Dyes' switch and numbers are the ruleset's - tuo_tunables rows, never a player row.
// The Rust twin declares the same names (entity.paintsDyes.*).
export const PAINTS_DYES_TUNABLES = Object.freeze({
  'paintsDyes.enabled': 1,        // 1 the two pots exist, 0 the rows leave the shelves and the pictures stay off the door
  'paintsDyes.shelf.min': 1,      // Clamp(Range(0, Quality), min, max) pots a lot
  'paintsDyes.shelf.max': 12,
});
let _over = null;
/** A number by its key; a test's overlay first. */
export function tune(key) {
  const v = _over?.[key] ?? PAINTS_DYES_TUNABLES[key];
  if (v === undefined) throw new Error(`paintsDyes: no tunable ${key}`);
  return v;
}
/** Run `fn` with some keys overridden. */
export function withTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}
