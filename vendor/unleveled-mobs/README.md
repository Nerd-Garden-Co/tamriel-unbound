# Unleveled Mobs 1.01 - JayH (the law ported from the shipped source; the tables as data)

**Unleveled Mobs for DFU 0.10.25 and Higher 1.01** for Daggerfall Unity, by **JayH** (shipped archive
`Unleveled Mobs for DFU 0.10.25 and Higher-51-1-01-1597285210.zip`, Nexus mod 51; three platform bundles, the Windows
one read: `StandaloneWindows/unleveled mobs.dfmod`, GUID `6aa1c7ad-b44c-4cf8-8fb4-ac5300329052`). The mod's own
description (its manifest): "Makes enemies spawn the same at all levels. Also changes spawns in dungeons to be more
consistent."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods."** The source's own
header: "License: MIT License (http://www.opensource.org/licenses/mit-license.php), Copyright (C) 2019 JayH" - the
author's words, in the archive.

## What is here

| File | sha256 (first 16) | bytes |
|---|---|---|
| the Windows bundle, `unleveled mobs.dfmod` (not carried) | `47008839aba9398c` | 4866 |
| `UnleveledMobs.dfmod.json` - the manifest, verbatim | `5c2b65446f1be76f` | 455 |
| `src/UnleveledMobsMod.cs` - the mod's one source, verbatim (the bundle ships it as a TextAsset) | `2f85f3ece29bc322` | 44290 |
| `tables.json` - the 38 tables InitMod writes, as twenty mobile ids each, generated from the source (test/characters/unleveledMobs.test.js regenerates and compares) | `1a531a419eb30b90` | 6140 |

What is NOT here: the Linux and macOS bundles (the same source), the Unity `.manifest` files. No DLL: the bundle
carries its source and nothing compiled.

## The port

- InitMod rewrites `RandomEncounters.EncounterTables[i]` for i = 0..37 (the nineteen dungeon types, 19 Underwater,
  20-37 the wilderness tables by climate, place and time of day) and leaves 38-44 as DFU has them. Kept as the source
  has it: a commented-out "Cemetery - DF Unity version" block that would have written the Orc Stronghold slot (dead
  code; the JS pin skips it as the compiler does).
- Law: `src/characters/unleveledMobs.js` - a selector on the encounter-table door (`characters/encounterTableDoor.js`,
  the shape Daggerfall Enemy Expansion's table writes take): the mod's table while the switch is on, DFU's own off;
  Rust `crates/tuo-characters/src/enemy/unleveled.rs`, pinned by `crates/tuo-characters/tests/unleveled_mobs_pins.rs`
  (the tables byte-pinned by sha256).
- Switch off by default (a rebalance; MODS-PLAN pairs it with Unleveled Quests). Online the encounter tables are
  ruleset rows (a server row is proposed). The install line (`installUnleveledMobs()` beside Meaner Monsters' in
  `systems/worldTick.js`) is the MB-F report's queue.
