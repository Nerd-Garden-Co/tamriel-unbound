// @ts-check
// M2-2: Killer Instincts' game keys as ruleset rows - which foes charge, leap and dash,
// how far and how fast, and how a ranged foe or a flyer keeps its distance change a fight for everyone in the room, so
// the switch and every maneuver key are G: the server's online, the shipped ruleset's offline, never a player row.
// The keys are the mod's own (vendor/killer-instincts/modsettings.json) under the law's prefix; the two Particles.*
// keys are P and stay the player's (modSettings.js). The Rust twin declares the same keys
// (crates/tuo-characters/src/enemy/killer_instincts/tables.rs). A hundredth-second slider is its slider value here.
export const KILLER_INSTINCTS_TUNABLES = Object.freeze({
  'killer_instincts.enabled': 1,
  'killer_instincts.Skills.BaseCooldown': 3,
  'killer_instincts.Skills.CooldownVariance': 1,
  'killer_instincts.Maneuvers.Enabled': 1,
  'killer_instincts.Maneuvers.MinimumDistance': 5,
  'killer_instincts.MovementOverrides.Enabled': 1,
  'killer_instincts.MovementOverrides.AllowInteriorFlying': 0,
  'killer_instincts.MovementOverrides.FlyingHeight': 2,
  'killer_instincts.MovementOverrides.RetreatSpeed': 1.0,
  'killer_instincts.MovementOverrides.RetreatMinimumDistance': 2,
  'killer_instincts.MovementOverrides.RetreatMaximumDistance': 8,
  'killer_instincts.Charge.Speed': 4,
  'killer_instincts.Charge.StartupDuration': 50,
  'killer_instincts.Charge.MinimumDistance': 2,
  'killer_instincts.Charge.MaximumDistance': 5,
  'killer_instincts.Charge.MaximumRangeOffset': 2,
  'killer_instincts.Jump.Speed': 4,
  'killer_instincts.Jump.StartupDuration': 25,
  'killer_instincts.Jump.MinimumDistance': 1,
  'killer_instincts.Jump.MaximumDistance': 3,
  'killer_instincts.Jump.MaximumRangeOffset': 2,
  'killer_instincts.Dash.Speed': 4,
  'killer_instincts.Dash.TargetDistance': 2,
});
/** The rows the mod reads as flags (1/0 here, true/false there). */
export const KILLER_INSTINCTS_FLAGS = Object.freeze(['Maneuvers.Enabled', 'MovementOverrides.Enabled', 'MovementOverrides.AllowInteriorFlying']);

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : KILLER_INSTINCTS_TUNABLES[key];
  if (v === undefined) throw new Error(`killer instincts tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in KILLER_INSTINCTS_TUNABLES)) throw new Error(`killer instincts tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
