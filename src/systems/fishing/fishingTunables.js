// @ts-check
// M2-6: every number of Fishing Framework 1.0's law, as the IL writes them (vendor/fishing-framework/il/).
// The Rust twin declares the same names in tuo_tunables (entity.fishing.*). 'fishing.puddle.join' is the port's own:
// how a catch joins Iliac Puddle No More's fish rows (off = the mod's Raw Fish alone).
export const FISHING_TUNABLES = Object.freeze({
  // ── the switch (: a gameplay mod's on/off is the ruleset's, never a player row) ──
  'fishing.enabled': 1,                     // 1 the mod runs, 0 the rows leave the shelves and the rod does nothing
  // ── the water [IL_0644 IsPlayerNearWater, IL_0c8c IsWaterTileAtPosition] ──
  'fishing.water.nearReach': 15,            // a water tile's edge within this of the feet (or the feet on one)
  'fishing.water.tileSize': 6.4,            // a terrain tile in world units; 128 a terrain
  // ── the cast [IL_15e8 CastRod, IL_1f98 HoldAndRelease] ──
  'fishing.cast.oldSpeed': 12,              // hold seconds x this = the throw, old rod
  'fishing.cast.premiumSpeed': 18,
  'fishing.cast.oldMax': 60,
  'fishing.cast.premiumMax': 120,
  'fishing.cast.step': 1,                   // the line is walked back from the throw's end in steps of this
  'fishing.cast.idleFrames': 20,            // frame 0 shown this many frames before the hold
  'fishing.cast.preFrames': 5,              // frames 0 and 1 after the release, each this long
  'fishing.cast.swingFrames': 50,           // frame 4, the swing's top
  'fishing.cast.returnFrames': 20,          // frames 3 and 2 on the way back
  // ── the bite [IL_2885.. LureMotor] ──
  'fishing.bite.baseIdle': 90,              // the denominator before luck, line slack
  'fishing.bite.baseReel': 70,              // the same while reeling (the right button held)
  'fishing.bite.luckDivisor': 2.5,          // luck / this (truncated) taken off the denominator
  'fishing.bite.distanceFalloff': 25,       // under this far from the feet the chance scales 0.1 -> 1
  'fishing.bite.distanceFloor': 0.1,
  'fishing.bite.baitFactor': 3,
  'fishing.bite.rollSeconds': 1,
  'fishing.bite.nibbleSeconds': 2,          // a nibble waits this long for the click
  // ── the reel ──
  'fishing.reel.motorSpeed': 3,             // units a second the line comes in, nothing hooked
  'fishing.reel.hookedBase': 1,             // hooked: this + strength / divisor (truncated)
  'fishing.reel.hookedStrengthDivisor': 50,
  'fishing.reel.closeEnough': 2,            // |dx| and |dz| under this = the hook is in
  'fishing.reel.fatigueHigh': 1.5,          // fatigue a second at strength 0 ...
  'fishing.reel.fatigueLow': 0.5,           // ... and at strength 100 (ceil'd each frame)
  'fishing.reel.tooTiredAt': 1,
  // ── the fish's runs ──
  'fishing.dash.distance': 10,
  'fishing.dash.interval': 3,
  'fishing.dash.chance': 0.5,
  'fishing.dash.cooldown': 5,
  'fishing.dash.speedFactor': 2,            // a run moves at this x the reel speed
  'fishing.dash.turn': 90,                  // a run heads within +-this of the player's facing
  'fishing.dash.snapEvery': 0.1,            // while it runs, the line is tested this often ...
  'fishing.dash.snapChance': 0.2,           // ... and parts at this chance
  'fishing.dash.tugWait': 0.2,              // the tug, then the run after this
  'fishing.dash.runWait': 0.5,
  // ── the catch [IL_2f15] ──
  'fishing.pearl.denomSlow': 25,            // 1 / lerp(this, that, (luck - 1) / 99)
  'fishing.pearl.denomFast': 10,
  'fishing.puddle.join': 'beside',          // the port's: 'beside' a species of the puddle's rows comes up with the Raw Fish, 'replace' instead of it, 'off' never
  // ── the rod [IL_1ac4 RodDurabilityHandler] ──
  'fishing.rod.wear': 10,
  'fishing.rod.breakAt': 10,                // a rod this worn or worse is gone
  'fishing.rod.oldDamagedBelow': 50,        // the worn one is picked among those under this ...
  'fishing.rod.premiumDamagedBelow': 100,   // ... (every damaged premium rod)
  // ── the sounds (x the sound volume) ──
  'fishing.sound.cast': 2.0,
  'fishing.sound.tug': 0.7,
  'fishing.sound.hookTug': 1.5,
  'fishing.sound.reel': 0.3,
  'fishing.sound.dash': 1.0,
  // ── the rod on the screen [IL_1484 OnGUI] ──
  'fishing.gui.refWidth': 320,
  'fishing.gui.refHeight': 200,
  'fishing.gui.rightOffset': 200,           // the picture sits this many pixels right of the centre
});

let _over = null;
/** A number by its key; a test's overlay first. */
export function tune(key) {
  const v = _over?.[key] ?? FISHING_TUNABLES[key];
  if (v === undefined) throw new Error(`fishing: no tunable ${key}`);
  return v;
}
/** Run `fn` with some keys overridden. */
export function withTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}
