# Varied Enemy Appearances 1.3.1 - GoatBoy-11 (the law ported from the shipped sources)

**Varied Enemy Appearances 1.3.1** for Daggerfall Unity, by **GoatBoy-11** (shipped archive
`Varied Enemy Appearances 1.3.1-1449-1-3-1-2026-11-11T03-48Z.zip`, Nexus mod 1449; three platform bundles, the Windows
one read: `Windows/varied_enemy_appearances.dfmod`, GUID `3e8dab85-2e1d-4d96-b907-2a1c285baccc`). The mod's own
description (its manifest): "Independent size, height, width, tone and darkening variation. Optional townspeople, static
NPC flats and selective colour-family hue variation. Compatible with Vanilla Enhanced enemy billboards."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) | bytes |
|---|---|---|
| the Windows bundle, `varied_enemy_appearances.dfmod` (not carried) | `1fc823438c72c5c6` (full `1fc823438c72c5c6ff80e38ea5c74406cc8e452400c12a550a6d804b4a700a31`) | 413450 |
| the Linux / macOS bundles (not carried, listed) | `eb1583478231a3de` / `3831f88b3fc36439` | - |
| `VariedEnemyAppearances.dfmod.json` - the manifest, verbatim | `4fa7e18aa31a52e4` | 980 |
| `modsettings.json` - the mod's settings, verbatim | `da879a34ea62fbf8` | 11817 |
| `src/VariationRules.cs` - the numbers, verbatim (the bundle ships its sources as TextAssets) | `7f9c0a62c2709fb8` | 5283 |
| `src/VariedAppearance.cs` - the per-enemy component, verbatim | `b2f2fd0edf90c183` | 12005 |
| `src/VariedEnemyAppearancesMod.cs` - the mod entry and settings, verbatim | `1a369e0326d20b81` | 11596 |

What is NOT here: the two compiled shaders (`VariedBillboard`, `VariedStandardBillboard` - the selective-hue pixel
arm; Unity shader assets, not text, and the port's billboard shader has no such arm yet), the `Readme.txt` (install
notes, quoted: "Includes tint classification for Daggerfall Enemy Expansion 1.3.4"). No DLL: the bundle carries its
sources and nothing compiled.

## The port

- Law: `src/characters/foeVariation.js` (VariationRules + VariedAppearance's Start/SetupFlat/OnEnable, 1:1), its door
  `src/characters/foeVariationDoor.js` (the switch and the settings off the mod-settings store, the host's one call);
  Rust `crates/tuo-render/src/bodies/variation.rs`, pinned against the JS by `crates/tuo-render/tests/foe_variation_pins.rs`.
- Host: `src/scenes/exteriorFoes.js` - a foe rolls at its mint, seeded by its number (the JS foe carries no save id,
  DW-E4; a puppet's number is its owner's, so both ends roll alike), its billboard's width and height scaled each frame,
  its `batch.tint` the multiply colour. The dungeon pool's and the watch's lines are reported (MB-F report).
- Not carried as the mod has it: System.Random is replaced by the port's own seeded stream (mulberry32 over the mod's
  SplitMix64 seed) drawing the same number of rolls in the mod's order; the pivot lift (FeetLift) is arithmetic the
  port's base-anchored quads never need; the selective hue is rolled and carried on the variation (`hue`) but no
  billboard shader draws it yet (an art-free GLSL arm, listed as left).
- Settings: the mod's keys under `varied-enemy-appearances` in Settings (Mods), `Section.Key` as the port spells a
  mod's keys. Online the look is the player's own (cosmetic), seeded by the foe's shared number.
