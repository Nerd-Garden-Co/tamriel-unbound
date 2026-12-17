# Climbing Overhaul 1.0.0-rc1 - demifiend000 (the grip, chance, speed and meter laws ported off the IL; the manifest, settings and meter picture vendored)

**Climbing Overhaul 1.0.0-rc1** for Daggerfall Unity 1.1.1, by **demifiend000** (shipped archive
`Climbing Overhaul 1356 1.0 2026-08-14T21-03Z 4rJJ9HoJM.zip`, Nexus mod 1356; GUID
`52fbb48d-545a-47e7-bfd8-6ce25e7bc85d`; the manifest's ContactInfo is the author's e-mail, kept out of this note).
The mod's own description: "Skill-based grip, slips, recovery, wall jumps, speed, HUD, and native
settings for DFU climbing."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions
have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `ClimbingOverhaul.dll` (29,696 bytes; the manifest lists no files - the bundle
carries the compiled script, the settings and one picture), depending on `daggerfall.harmony`.
`ClimbingBalance` holds the curves: by the live Climbing skill, a slip chance (30% at skill 10 down
to 1% at 100), a regain chance (35% to 99%), a clean range of wall (7 to 27 feet, doubled to world
units), and by the fatigue fraction a fresh grip (0 to 1). `ClimbingOverhaulRuntime` patches
`ClimbingMotor` with Harmony: a grip that starts fresh from the fatigue, drains by the distance
climbed over the clean range (a stationary climber drains a quarter of the climb speed's worth),
and at zero drops the climber as an exhausted free fall with a fatigue cost; a climb that speeds up
with skill (0.75 + 0.005 x skill); a quicker wall entry; a regain roll when a stopped climber's
slip would clear for free; a chance override that turns the continue check (50) into
`100 - (100 - success) x SlipChance` and the regain check (20) into the regain curve, the start
and grasp checks keeping DFU 1.1.1's own formula; and `ClimbingGripHud`, a 51x12 meter at four
times its size, filled by the grip in red, amber or green.

## What is here

- `climbing-overhaul.dfmod.json` - the shipped manifest, verbatim.
- `modsettings.json` - the shipped settings, verbatim (`Gameplay`: FiniteGrip, GripDrain,
  SlipChance, FatigueAttrition, EnhancedWallJump, ResponsiveClimbingEntry; `Hud`: ShowGripMeter,
  ShowGripPercentage); `src/systems/modSettings.js` restates them.
- `ClimbingOverhaul.dll` - the compiled script, byte for byte (sha256
  `8adeb3ca6ef5f8579df8151c3c311e9a596bb6bfc07c850deb2e3328a18cb964`); read, never run.
- `il/ClimbingOverhaul.il.txt` - its IL (`tools/ilDump.py`), the port's law; the seven anchor
  tables are read out of the assembly's data (the IL names only their blobs).
- `Textures/meter.png` - the bundle's one Texture2D, the 51x12 grip meter frame, written as PNG
  (sha256 `978823d298a2b136e5a497b22ececa67fcc4fd67e01df7d24df88b415de67c24`); the mod's own art.

What is NOT here: the archive's zip. Bundle sha256
`575a7983e5efc9da12788688b859595a829d84c634fba0e4ae7b85399e26f72b` (20,716 bytes).

## What the port takes

The curves, the chance override, the grip episode, the speed and entry arms and the meter law:
`src/player/climb/climbOverhaulBalance.js`, `climbOverhaulGrip.js`, `climbOverhaulMeter.js`,
`climbOverhaulDeps.js` (pinned by `test/player/climb/climbOverhaul.test.js`), the arms in
`src/player/climbing.js` and `src/player/motor.js`; Rust `crates/tuo-characters/src/climb_overhaul/`
(pins `crates/tuo-characters/tests/climb_overhaul_pins.rs`). The wall-jump arms ride DFU's
AdvancedClimbing wall eject, which the port never runs (Ledger A): carried as law, pinned, never
reached (the design notes).
