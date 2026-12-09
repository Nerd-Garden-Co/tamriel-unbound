// @ts-check
// M2-9: Lousy Lycans' switch and numbers are the ruleset's - tuo_tunables rows, never a player row.
// The Rust twin declares the same names (entity.lousyLycans.*). Off by default: a rebalance over the port's own law.
export const LOUSY_LYCANS_TUNABLES = Object.freeze({
  'lousyLycans.enabled': 0,                  // 1 the mod's rules answer the hosts, 0 the port's own lycanthropy stands
  'lousyLycans.raise.baseSeconds': 109000,   // the full moon's lost day: base + Range(extraMin, extraMax) seconds ...
  'lousyLycans.raise.extraMin': 1000,
  'lousyLycans.raise.extraMax': 4000,
  'lousyLycans.raise.dayLess': 20000,        // ... less this by day
  'lousyLycans.tavernClockBack': 250,        // the tavern's clock set back after the night
});
let _over = null;
/** A number by its key; a test's overlay first. */
export function tune(key) {
  const v = _over?.[key] ?? LOUSY_LYCANS_TUNABLES[key];
  if (v === undefined) throw new Error(`lousyLycans: no tunable ${key}`);
  return v;
}
/** Run `fn` with some keys overridden. */
export function withTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}
