// @ts-check
// M2-9: Trespasser's switch, its G setting keys (the mod's own names, under `trespasser.`) and the
// law's numbers are the ruleset's - tuo_tunables rows, never player rows; the defaults are modsettings.json's as
// shipped. The Rust twin declares the same names (netlaw.trespasser.*). The P keys (the alert and highlight messages,
// the highlight toggle, duration, input and colour) are not here: trespasserSettings.js keeps their shipped defaults
// and a host may make them player rows.
export const TRESPASSER_TUNABLES = Object.freeze({
  'trespasser.enabled': 0,                        // 1 the trespass arms run (with the lockpick law un-held), 0 DFU's own stands
  'trespasser.Reset.Interval': 1,                 // seconds before a failed pick attempt resets
  'trespasser.Reset.RequireTools': 1,
  'trespasser.Reset.Alert': 1,
  'trespasser.Reset.BaseAlertChance': 0,
  'trespasser.Reset.VanillaAlertFormula': 0,
  'trespasser.Dispel.Enable': 1,
  'trespasser.Dispel.SkillRequirement': 95,
  'trespasser.Dispel.BaseChance': 0,
  'trespasser.Dispel.RequireTools': 1,
  'trespasser.Disarm.Enable': 1,
  'trespasser.Disarm.BaseChance': 0,
  'trespasser.Disarm.RequireTools': 1,
  'trespasser.Disarm.AlwaysTriggerOnFail': 0,
  "trespasser.Thieves'Tools.ConditionDamage": 5,  // tools wear: lock x this x (1 - Lockpicking / 100)
  'trespasser.RandomLockedDoors.Enabled': 1,
  'trespasser.RandomLockedDoors.LockChance': 50,
  'trespasser.RandomLockedDoors.HidePeopleFlats': 1,
  'trespasser.Bash.Open': 1,
  'trespasser.Bash.BaseOpenChance': 0,
  'trespasser.Bash.Alert': 1,
  'trespasser.Bash.BaseAlertChance': 0,
  'trespasser.Bash.Damage': 1,
  'trespasser.Bash.DamageMultiplier': 5,
  'trespasser.Bash.LockedOnly': 0,
  'trespasser.Bash.ResetPickAttempt': 0,
  'trespasser.Compatibility.SkulduggeryLockpick': 0,
  'trespasser.Detection.Enable': 1,
  'trespasser.Detection.Range': 3,                // (Range + 1) x 8 metres
  'trespasser.Detection.BaseChance': 0,
  'trespasser.Detection.SpeedLimit': 1,
  'trespasser.dispel.perPoint': 15,               // the dispel chance: 15 a Lockpicking point over the requirement
  'trespasser.tools.wearBase': 50,                // a failed dispel or disarm wears the tools (base - chance), at least 1
  'trespasser.detect.senseBonus': 20,             // a light, Acute Hearing, lycanthropy: +this each
  'trespasser.reset.alertBase': 25,               // the mod's alert: this + lock + base - the Stealth and Lockpicking terms
  'trespasser.bash.alertBase': 10,                // the bash's alert: this + the dungeon row or the building's quality
  'trespasser.locks.dungeonMax': 11,              // a dungeon door's lock: Range(1, this)
  'trespasser.guards.cap': 5,                     // guards at the door: Range(1, (cap - loaded) + 1)
});
let _over = null;
/** A number by its key; a test's overlay first. */
export function tune(key) {
  const v = _over?.[key] ?? TRESPASSER_TUNABLES[key];
  if (v === undefined) throw new Error(`trespasser: no tunable ${key}`);
  return v;
}
/** Run `fn` with some keys overridden. */
export function withTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}
