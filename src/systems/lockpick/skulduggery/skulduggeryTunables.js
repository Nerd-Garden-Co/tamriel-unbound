// @ts-check
// M2-9: Skulduggery's switch and numbers are the ruleset's - tuo_tunables rows, never a player row.
// The Rust twin declares the same names (netlaw.skulduggery.*). Off by default, and behind the held lockpick law.
export const SKULDUGGERY_TUNABLES = Object.freeze({
  'skulduggery.enabled': 0,                 // 1 the thief rebalance runs (with the lockpick law un-held), 0 DFU's own stands
  'skulduggery.counter.alarm': 100,         // the burglary counter that calls the guards
  'skulduggery.counter.voicesUnder': 50,    // under this the house hears voices, at 0 a knock
  'skulduggery.counter.gainHi': 200,        // Clamp(Range(100, hi) - Luck, 10, 100) a round
  'skulduggery.counter.shelfGainHi': 300,   // the same for a shelf grabbed in a closed shop
  'skulduggery.bribe.base': 300,            // the bribe: base x severity / max(1, Mercantile / 10)
  'skulduggery.tools.bonus': 20,            // each tool worn: +this to its skill
});
let _over = null;
/** A number by its key; a test's overlay first. */
export function tune(key) {
  const v = _over?.[key] ?? SKULDUGGERY_TUNABLES[key];
  if (v === undefined) throw new Error(`skulduggery: no tunable ${key}`);
  return v;
}
/** Run `fn` with some keys overridden. */
export function withTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}
