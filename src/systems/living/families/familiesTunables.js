// @ts-check
// every number of Families of Daggerfall 1.1's law, as the IL writes them
// (vendor/families-of-daggerfall/il/). The Rust twin declares the same names in tuo_tunables (living.families.*).
// Every key is G: who lives in a home, whose windows glow, whether a break-in is caught are the
// room's facts, the ruleset's offline and online - no player row.
export const FAMILIES_TUNABLES = Object.freeze({
  'families.enabled': 1,                  // the mod's whole switch
  'families.lightsOut': 1,                // modsettings LightsOutScript: windows by trade and hour
  'families.breakIn': 1,                  // modsettings BreakInScript: lights out around an intruder, the stealth check
  'families.names': 1,                    // modsettings TalkWindowScript: the family names and the greeting bands
  // ── the stealth check [PeriodicStealthCheckCoroutine, IL_ca3b..IL_ccd6] ──
  'families.stealth.tickSeconds': 0.1,    // the coroutine's wait
  'families.stealth.checkSeconds': 7,     // a check after this much waited
  'families.stealth.base': 0.5,           // clamp01(base - stealth / skillDivisor + luck / luckDivisor + U(-jitter, jitter))
  'families.stealth.skillDivisor': 180,
  'families.stealth.luckDivisor': 1000,
  'families.stealth.jitter': 0.1,
  'families.stealth.runPerTick': 0.1,     // added to the chance for every tick the player ran
  'families.stealth.dogMult': 3.5,        // a guard dog in the room: chance x this + dogAdd
  'families.stealth.dogAdd': 0.1,
  'families.stealth.tallyXp': 5,          // a passed check tallies Stealth by this
  'families.caught.guards': 3,            // guards spawned at the player when no enter marker stands
  'families.crickets.volume': 0.8,        // the crickets loop (SoundClips 6) while the lights are out
});

let _over = null;
/** A number by its key; a test's overlay first. */
export function tune(key) {
  const v = _over?.[key] ?? FAMILIES_TUNABLES[key];
  if (v === undefined) throw new Error(`families: no tunable ${key}`);
  return v;
}
/** Run `fn` with some keys overridden. */
export function withTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}
export const familiesOn = () => tune('families.enabled') === 1;
export const familiesLightsOutOn = () => familiesOn() && tune('families.lightsOut') === 1;
export const familiesBreakInOn = () => familiesOn() && tune('families.breakIn') === 1;
export const familiesNamesOn = () => familiesOn() && tune('families.names') === 1;
