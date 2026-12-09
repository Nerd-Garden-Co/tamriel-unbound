# Blood N' Dirt 1.0.1 - GoatBoy-11 (the law ported from the shipped sources; the mask vendored as the author drew it)

**Blood N' Dirt 1.0.1** for Daggerfall Unity, by **GoatBoy-11** (shipped archive
`Blood N' Dirt-1447-1-0-1-2026-10-28T05-33Z-8Veevj3ZU.zip`, Nexus mod 1447; three platform bundles, the Windows one
read: `Windows/blood_n_dirt.dfmod`, GUID `127f85bd-16d7-4a65-ae33-8f007024792f`). The mod's own description (its
manifest): "Enemies show more blood the more hurt they are, and carry dirt that builds up the longer they fight. Wounds and grime sit on the body and turn with the enemy. Blood and dirt each have an on/off switch, a blend mode and an opacity. Works with Advanced NPCs and Daggerfall Enemy Expansion; needs neither."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

`tools/bloodNDirtExtract.mjs` reads the bundle with the tree's own UnityFS reader and writes every file below; run
without `--write` it proves the tree carries the bundle byte for byte.

| File | sha256 (first 16) | bytes |
|---|---|---|
| the Windows bundle, `blood_n_dirt.dfmod` (not carried) | `49d85053e3b517b3` | 4489321 |
| the Linux / macOS bundles (not carried, listed) | `ffeefe633c7acf2f` / `6eb0567de6226f74` | - |
| `BloodiedEnemies.dfmod.json` - the manifest, verbatim | `013cedb068b16f90` | 987 |
| `modsettings.json` - the mod's settings, verbatim | `ec8abbef117d529b` | 4596 |
| `src/BloodRules.cs` - the numbers, verbatim | `516bcf368f2082a7` | 6246 |
| `src/BloodOverlay.cs` - the per-enemy overlay, verbatim | `c48b905e1a2f77d7` | 13677 |
| `src/BloodiedEnemiesMod.cs` - the mod entry, settings and save data, verbatim | `2bfe7e5f0f192273` | 14429 |
| `Textures/BloodMask_Generic.png` - the generic mask, 1024x1536 (eight facing columns of six 1:2 cells), the bundle's RGB24 texel encoded losslessly as RGBA PNG and read back before it was written | `6d374862c4f38eae` | 4295269 |

What is NOT here: the compiled `BloodOverlay.shader` (a Unity shader asset, not text: the mask sampled over the
sprite under the seven blend modes - the port's billboard shader has no such arm yet), the `Readme.txt` (install
notes, quoted: "1.0.1: supports Vanilla Enhanced - Villains & Monsters custom enemy billboards"). 1.0.1 ships no
per-enemy `BloodMask_<id>` mask. No DLL: the bundle carries its sources and nothing compiled.

## The port

- Law: `src/combat/bloodNDirt.js` (BloodRules + BloodOverlay's Start/LateUpdate, 1:1: facing, cell, damage, who bleeds,
  starting dirt by the seed, fighting seconds at the staggered check, an ally cleaned by game time, the dirt steps, the
  bob), its door `src/combat/bloodNDirtDoor.js` (the switch, the settings, the mask); Rust
  `crates/tuo-render/src/bodies/blood_dirt.rs`, pinned by `crates/tuo-render/tests/blood_n_dirt_pins.rs`.
- Not carried as the mod has it: System.Random's seed for an enemy with no save id is the port's own roll; the
  console command `bloodied` and the save interface (fighting seconds by save id) are the hosts' when the overlay draws.
- Left: the draw - a billboard shader arm sampling the mask's cell over the sprite under the blend mode, the per-frame
  uniforms `overlayUniforms` names - and the foe hosts' state (the MB-F report's left column). Online the overlay is
  the player's own (cosmetic) off the foe's shared number and health.
