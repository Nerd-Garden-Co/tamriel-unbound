# Dungeon Traps 1.2.1 - GoatBoy-11 (ported off the shipped sources; its sprites, xml and cries vendored as the bundle holds them)

**Dungeon Traps 1.2.1** for Daggerfall Unity 1.1.1, by **GoatBoy-11** (shipped archive
`Dungeon Traps 1.2.1 1464 1.2.1 2026-11-15T15-06Z RX66mwW3u.zip`, Nexus mod 1464; the bundle
`Windows/dungeon_traps.dfmod`, GUID `22dbd59e-57f0-4d29-a650-3fca43a9c1a1`; ContactInfo
`https://github.com/GoatBoy-11/dungeon_traps`). The mod's own description (its manifest): "Traps in dungeons: spikes
shoot up from the floor, arrows and poisoned darts fly from the walls, blades swing from the ceiling, spears thrust and
flames roar out of the walls, platforms crush you against the ceiling, trip wires send boulders rolling or drop nets,
bear traps bite, alarm bells call the monsters, rockfalls, swinging logs, rune glyphs and gas vents wait for the
careless, chests and doors are rigged, some chests are mimics, and spiked ceilings and closing walls trap you in rooms
that lock behind you. Hidden traps must be noticed (Stealth, Luck) and can be disarmed in steal mode. Each kind can be
switched off. Each dungeon always has the same traps." No dependencies; with Daggerfall Enemy Expansion on, DEX
registers the mimic from the two tables here instead of the mod.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

The bundle carries no DLL: DFU compiles the mod's twelve C# sources at load, and they ship as text assets. Every file
below sits at the path the mod's own manifest (`DungeonTraps.dfmod.json`, verbatim) names under
`Assets/Game/Mods/DungeonTraps/` (its `Sounds/` is `Sound/` here, the port's sound door's folder).

`tools/dungeonTrapsExtract.mjs` reads the bundle with the tree's own UnityFS reader (`src/formats/unity/unityBundle.js`):
the sources, `modsettings.json`, the two mimic tables and the 42 billboard xml scales go out byte for byte; the 228
sprites (Unity's RGBA32 import of the author's PNGs, no mip chain) go out as indexed PNG where they fit a palette and
RGBA where they do not, each read back and compared drawn pixel for drawn pixel before it is written - nothing
resampled, recoloured or redrawn; the three cries (Unity's Vorbis FSB5 import of the author's `.wav`) go out as Ogg
with their Vorbis packets untouched, only the container rebuilt (`tools/lib/fsb5Vorbis.mjs`, setup header
`vendor/vorbis-fsb-setups/setup_d6e0bbd4.bin`). Run without `--write` the tool proves the tree carries every file byte
for byte (290 files). Nothing here is run.

| File | sha256 |
|---|---|
| the archive, `Dungeon Traps 1.2.1 1464 1.2.1 2026-11-15T15-06Z RX66mwW3u.zip` (6,802,167 bytes) | `05f6541fe98d1f42f3e8deb13ab042a1b604b2155e121403114ae48509c1f546` |
| `Windows/dungeon_traps.dfmod` (2,686,626 bytes; the bundle read) | `67b750ed1023cf0a874af56497266350e7705aec30bb3360e5ceae580723172f` |
| `Linux/dungeon_traps.dfmod` (2,686,624 bytes; not read) | `d2f44bfd9f0dfcbef4e5418cd1d282915c56ad5966d2b18a744f5d00f7aa8336` |
| `macOS/dungeon_traps.dfmod` (2,686,623 bytes; not read) | `3b67fe7b8ca952b14571f73fc4a9bf05abf7838dd421a0fba3ee61c401e23ef5` |

| Text file | bytes | sha256 (first 16) |
|---|---|---|
| `DungeonTraps.dfmod.json` (the manifest, re-indented) | 19,908 | `c85a355567dc3336` |
| `modsettings.json` (20 trap-kind sections + Traps) | 26,130 | `a73e8db95fb6f110` |
| `Mimic/DungeonTrapsMimic.mdb.csv` (the mimic's enemy row) | 494 | `30d3d8b157597912` |
| `Mimic/DungeonTrapsMimic.cdb.csv` (its career) | 214 | `39e4718bd14d9f83` |
| `Scripts/TrapRules.cs` | 8,663 | `4e1d6de35ffbc1ff` |
| `Scripts/Traps.cs` | 35,085 | `5f030d79b5ed94d1` |
| `Scripts/MovingTraps.cs` | 17,339 | `f6a614fbd29e225e` |
| `Scripts/BoulderRuns.cs` | 11,100 | `70bb71fa12f6b6ca` |
| `Scripts/Boulder.cs` | 26,594 | `1da89cbfe3882221` |
| `Scripts/NewTraps.cs` | 27,474 | `068d9cd36d7fe183` |
| `Scripts/Mimic.cs` | 21,821 | `ec343e13018c0a3a` |
| `Scripts/Projectiles.cs` | 6,853 | `ca7f8a77e19bf374` |
| `Scripts/MoreTraps.cs` | 37,376 | `b6b1c692f954f101` |
| `Scripts/CeilingRooms.cs` | 9,469 | `5b8b994f979be91b` |
| `Scripts/Ceiling.cs` | 22,485 | `2443553008198508` |
| `Scripts/DungeonTrapsMod.cs` | 53,171 | `c9d55f623073d74d` |

| Pictures | files | size | bundle format | PNG | bytes |
|---|---|---|---|---|---|
| `Textures/` (archive 2848, standard: records 0-4 move, 5-9 bite, 10-14 hurt, 15-19 idle, 20 corpse; 1-5 frames each) | 76 | 56x52 | RGBA32 | 76 RGBA | 202,282 |
| `Textures/Low/` (archive 2851, three quarters; its 21 `.xml` scale 1.3333333) | 76 + 21 xml | 42x39 | RGBA32 | 12 indexed, 64 RGBA | 134,062 |
| `Textures/HD/` (archive 2852, four times; its 21 `.xml` scale 0.25) | 76 + 21 xml | 224x208 | RGBA32 | 76 RGBA | 1,803,282 |

Total 2,139,626 bytes of PNG over the 228 pictures; the xml files are 94-104 bytes each (`<info><scaleX/><scaleY/></info>`).

| Sound | clip | setup | bytes | sha256 (first 16) |
|---|---|---|---|---|
| `Sound/2848.ogg` (the mimic's cry: waking, and its bark while it hunts) | mono 44,100 Hz, 51,641 samples (1.171 s) | `d6e0bbd4` | 18,710 | `0846fe7ebfe99e45` |
| `Sound/2849.ogg` (hurt) | mono 44,100 Hz, 34,663 samples (0.786 s) | `d6e0bbd4` | 13,074 | `c87d00095cb4778a` |
| `Sound/2850.ogg` (death) | mono 44,100 Hz, 37,794 samples (0.857 s) | `d6e0bbd4` | 13,131 | `f071e144db2062d0` |

`Sound/sounds.json` is the tool's record of the three clips. What is NOT here: nothing is left out of the bundle;
the archive held only the three platform bundles and `Readme.txt`.

## The port

the design notes states the law as the sources have it. JS: `src/systems/dungeon/traps/` (one file
per concern: rules, settings, placement, runs, rooms, notice, interact, hurt, plates, moving, mimic, textures, kits).
Rust: `crates/tuo-stages/src/dungeon_traps/` replaying the same pins (`crates/tuo-stages/tests/dungeon_traps_pins.rs`).
The pack's switch (default on), Features row and credit row come from `pack.json` (kind `data`, group `world`).
`rw-palette.json` (DIRECTIVE 41) names every trap kind as a thing Raven Wright places by hand in a handcrafted dungeon;
a hand-placed record and the seed placer make the one trap struct (`placed_by: rw | seed`) and run the one law.
