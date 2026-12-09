# New Canon Locations 0.38 - author not named in the archive (Nexus 83) (twenty-two canon locations vendored byte for byte)

**New Canon Locations 0.38** for Daggerfall Unity, by an **author not named in the archive (Nexus 83**; MODS-PLAN
names Uncanny_Valley from memory, unconfirmed - the Nexus page was not read) (shipped archive
`New Canon Locations-83-0-38-1617653335.zip`, 61,896 bytes, sha256 `667d25596b5760ec...`, dated 2017; twenty-two loose
`WorldData/locationnew-<name>-<region>.json`, no bundle, no manifest, no readme, no GUID). What it does, from its
files: towns, forts and dungeons the wider Elder Scrolls canon places in the Iliac Bay's regions but Daggerfall never
built - Camlorn, Farrun, Evermore, Elinhir, Dragonstar, Belkarth Guard, Cloud Spring, King's Guard, Dunlain Falls,
Heldorn Mount, Chasetown, Cliff Keep, Dragon Gate, Dunkarn Haven, Eagle Brook, Ebon Wastes, Black Wastes, Kelps Yat,
and four stand-alone dungeons (Crypt of Heart, Fang Lair, the Mines of Khuras, Stonekeep) - laid out of Daggerfall's own
blocks (every block name a BLOCKS.BSA name; no new block, no new model, no new picture).

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

The twenty-two files exactly as the archive ships them, 647,273 bytes on disk - 18 towns and hamlets with 3,852
buildings between them, 10 of them with a dungeon (114 dungeon blocks; Camlorn's file says `BlockCount: 1` over eight `Blocks` - the readers walk the array, as DFU's deserializer does, pinned as-is). Nothing was edited, re-indented or re-saved.

| File | Name | Region | MapId | LocationId | Type / dungeon | Map pixel | Grid | Buildings | Dungeon blocks | Bytes | sha256 (first 16) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `locationnew-belkarth-1.json` | Belkarth Guard | Dragontail Mountains (1) | 405983 | 50111 | TownCity / HumanStronghold | 983,405 | 6x7 | 515 | 12 | 83294 | `8795f313e99cd830` |
| `locationnew-blackwastes-57.json` | Black Wastes | Gavaudon (57) | 224975 | 50109 | TownVillage / NoDungeon | 975,224 | 2x2 | 72 | 0 | 12509 | `0f423f16c40aa0a7` |
| `locationnew-camlorn-40.json` | Camlorn | Ykalon (40) | 1381 | 50101 | TownCity / RuinedCastle | 381,1 | 7x7 | 410 | 8 (header says 1) | 66723 | `60bd6ae09d8f1b1f` |
| `locationnew-chasetown-20.json` | Chasetown | Sentinel (20) | 370375 | 50113 | TownVillage / NoDungeon | 375,370 | 1x4 | 75 | 0 | 12984 | `e562abe7b1c156a7` |
| `locationnew-cliffkeep-1.json` | Cliff Keep | Dragontail Mountains (1) | 392973 | 50119 | TownVillage / NoDungeon | 973,392 | 3x2 | 106 | 0 | 17788 | `b3a5fb6fe0a4d114` |
| `locationnew-cloudspring-16.json` | Cloud Spring | Wrothgarian Mountains (16) | 56977 | 50108 | TownVillage / NoDungeon | 977,56 | 2x7 | 233 | 0 | 37507 | `eb4ea630824ae747` |
| `locationnew-cryptofheart-57.json` | Crypt of Heart | Gavaudon (57) | 269987 | 50121 | DungeonLabyrinth / Crypt | 987,269 | 1x1 | 0 | 17 | 4039 | `a310ed683b5e2ec7` |
| `locationnew-dragongate-1.json` | Dragon Gate | Dragontail Mountains (1) | 391986 | 50128 | TownVillage / NoDungeon | 986,391 | 3x2 | 119 | 0 | 19718 | `620af71de8ed1896` |
| `locationnew-dragonstar-1.json` | Dragonstar | Dragontail Mountains (1) | 378984 | 50105 | TownCity / NoDungeon | 984,378 | 5x7 | 246 | 0 | 39917 | `a0de600bc55abf1d` |
| `locationnew-dunkarnhaven-57.json` | Dunkarn Haven | Gavaudon (57) | 225983 | 50110 | TownVillage / NoDungeon | 983,225 | 2x2 | 53 | 0 | 9647 | `e74284b95f81a665` |
| `locationnew-dunlain-16.json` | Dunlain Falls | Wrothgarian Mountains (16) | 73968 | 50116 | TownVillage / NoDungeon | 968,73 | 3x1 | 66 | 0 | 11574 | `6146ecc710c5d907` |
| `locationnew-eaglebrook-40.json` | Eagle Brook | Ykalon (40) | 1393 | 50117 | TownVillage / NoDungeon | 393,1 | 3x1 | 28 | 0 | 5748 | `b13cf6b196911f81` |
| `locationnew-ebonwastes-40.json` | Ebon Wastes | Ykalon (40) | 28330 | 50126 | TownVillage / Cemetery | 330,28 | 2x3 | 59 | 1 | 10823 | `bf982783a96ca1c3` |
| `locationnew-elinhir-1.json` | Elinhir | Dragontail Mountains (1) | 474979 | 50114 | TownCity / Prison | 979,474 | 4x5 | 136 | 5 | 23487 | `a0ca044691cd9b5f` |
| `locationnew-evermore-57.json` | Evermore | Gavaudon (57) | 224978 | 50120 | TownCity / NoDungeon | 978,224 | 7x7 | 400 | 0 | 63892 | `6a3a1fb33b50d4ca` |
| `locationnew-fanglair-52.json` | Fang Lair | Mournoth (52) | 320981 | 50122 | DungeonLabyrinth / DragonsDen | 981,320 | 1x1 | 0 | 19 | 4331 | `84d624f81170e001` |
| `locationnew-farrun-16.json` | Farrun | Wrothgarian Mountains (16) | 31961 | 50130 | TownCity / OrcStronghold | 961,31 | 7x7 | 562 | 11 | 90532 | `1f3461994e4f7fe7` |
| `locationnew-heldornmount-1.json` | Heldorn Mount | Dragontail Mountains (1) | 385977 | 50118 | TownHamlet / NoDungeon | 977,385 | 7x2 | 203 | 0 | 32861 | `f4c89cd723d6c444` |
| `locationnew-kelpsyat-43.json` | Kelps Yat | Abibon-Gora (43) | 498147 | 50129 | TownVillage / NoDungeon | 147,498 | 4x1 | 77 | 0 | 13220 | `a07c54a0c116a665` |
| `locationnew-khuras-5.json` | Mines of Khuras | Dwynnen (5) | 153517 | 50103 | DungeonKeep / Mine | 517,153 | 1x1 | 0 | 11 | 3120 | `1745ec78e7f07cda` |
| `locationnew-kingsguard-38.json` | King's Guard | Phrygias (38) | 9461 | 50124 | TownHamlet / Mine | 461,9 | 5x6 | 492 | 17 | 80170 | `6691c4cd67ca29ed` |
| `locationnew-stonekeep-11.json` | Stonekeep | Dak'fron (11) | 499723 | 50106 | DungeonLabyrinth / RuinedCastle | 723,499 | 1x1 | 0 | 13 | 3389 | `7bdaf834f9bada54` |

(`Map pixel` is `Longitude/128, 499 - Latitude/128` - MapsFile's own sum, where the travel map draws the place.)

## How it is read

The pack's `WorldData/` folder is the world-data door's loose arm, which every vendor already rides (`src/scenes/
modWorldData.js` globs `vendor/*/WorldData/*.json` and registers each file by its DFU name behind the vendor's `Enabled`;
Rust `crates/tuo-world/src/worlddata/door.rs` `load_door` reads each vendor's `WorldData/*.json` the same way). A
`locationnew-*-<region>.json` is WorldDataReplacement.GetDFRegionAdditionalLocationData's arm: the region gains the
location at the end of its table (`locationCount` + 1, a new index past MAPS.BSA's), reached by name on the travel map
and by its MapId; its dungeon blocks are Daggerfall's own (`B0000010.RDB`, `S0000040.RDB`...), so the dungeon stands as
any classic dungeon of that layout. A location whose MapId or name a classic location already has is refused by both
doors (the C# throws; the port logs and skips) - the pins check none of the twenty-two collides, and none shares a map
pixel with a classic location (`test/formats/worldData/mbw_world_packs.test.js`; Rust
`crates/tuo-world/tests/mbw_world_packs_pins.rs`).

The pack ships ON (a world pack of Daggerfall's own pieces). Online the world is the ruleset's: a room's server must
carry the same twenty-two files, or the room refuses the pack (server.csv row proposed by MB-W).

What is NOT here: nothing was left out. No overlap with the held Tamriel lands was found: none of the twenty-two names
appears in `src/systems/heldFeatures.js`, `crates/tuo-entity/src/held.rs` or `vendor/tuo-oblivion-tear`.

## Raven Wright (DIRECTIVE 41)

`rw-palette.json` (tools/mbwRwPalette.mjs, `src/systems/packRwPalette.js` worldPackPalette; test-pinned equal) lists the
twenty-two files as `location` kits (name, region, MapId, LocationId, map pixel, grid, buildings, dungeon blocks) so the
RW World lane can open and edit them as the pack's own files (pack kind `world`).
