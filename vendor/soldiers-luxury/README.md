# Soldier's Luxury (Renovation Project) 1.3 - azimovhaas8 (twenty-four guild-hall interiors vendored byte for byte; the two Knights of the Horn halls left to MB-G)

**Soldier's Luxury Overhaul 1.3** ("Soldier's Luxury - Guild Renovation Project 1.3") for Daggerfall Unity 1.0.0, by
**azimovhaas8** (ContactInfo "AzimovYuri88 (NexusMods)"; shipped archive
`Soldier's Luxury (Renovation Project) 1.3-234-1-3-1706949038.zip`, 62,883 bytes, sha256 `995f3074ffbf65b9...`, Nexus
mod 234; the bundle `soldier's luxury overhaul .dfmod`, 113,929 bytes, GUID `63f57b73-fd11-4a74-904c-c0d0510ae160`).
The mod's own description (its manifest): "Visual overhaul of all Knightly Orders and Fighter Guilds in the World of
Daggerfall."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

| File | sha256 (first 16) |
|---|---|
| the archive, `Soldier's Luxury (Renovation Project) 1.3-234-1-3-1706949038.zip` (62,883 bytes) | `995f3074ffbf65b9` |
| the bundle, `soldier's luxury overhaul .dfmod` (113,929 bytes; not vendored - its 27 TextAssets are) | `1115abe01ed600bc` |
| `Soldier's Luxury - Guild Renovation Project 1.3.dfmod.json` - the manifest, verbatim (2,902 bytes) | `e2d8c23cede834a3` |

## What the mod is

No code (the manifest lists no script). Twenty-six building records as the World Data Editor writes them
(`<BLOCK>.RMB-<index>-building<n>.json`: the record's FactionId / BuildingType / Quality / NameSeed and its whole
RmbSubRecord - exterior and interior models, flats, people and doors; no AutoMapData), one per Fighters Guild or
Knightly Order hall: the eight `FIGH*` fighters' halls, the Order halls `KCAN` (Candle), `KDRA` (Dragon), `KFLA`
(Flame), `KHAW` (Hawk), `KOWL` (Owl), `KRAV` (Raven), `KROS` (Rose), `KSCA` (Scarab), `KWHE` (Wheel), `KHOR` (Horn), and
one castle hall (`CUSTGA17`). The bundle holds nothing else.

## What is here

Twenty-four of the twenty-six records, written out as the bytes of their TextAssets (`tools`: the tree's own UnityFS
reader, `src/formats/unity/unityBundle.js`, through a scratch driver; nothing re-indented, nothing re-saved):

| File | Block | BLOCKS.BSA index | Record | FactionId | BuildingType | Quality | NameSeed | Exterior 3d / flats | Interior 3d / flats / people / doors | AutoMap | Bytes | sha256 (first 16) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `CUSTGA17.RMB-512-building0.json` | CUSTGA17.RMB | 512 | 0 | 0 | 11 | 19 | 0 | 14 / 9 | 90 / 91 / 10 / 3 | none | 85143 | `157724ae13d66513` |
| `FIGHAA00.RMB-672-building16.json` | FIGHAA00.RMB | 672 | 16 | 0 | 11 | 7 | 0 | 4 / 3 | 80 / 42 / 4 / 0 | none | 56033 | `6081b3a274a9abce` |
| `FIGHAA01.RMB-804-building0.json` | FIGHAA01.RMB | 804 | 0 | 0 | 11 | 7 | 0 | 4 / 4 | 81 / 42 / 4 / 0 | none | 56812 | `3b9e24f6855b4daf` |
| `FIGHAA02.RMB-676-building11.json` | FIGHAA02.RMB | 676 | 11 | 0 | 11 | 7 | 0 | 4 / 3 | 80 / 42 / 4 / 0 | none | 56038 | `a8e274c61d39658e` |
| `FIGHBL00.RMB-677-building0.json` | FIGHBL00.RMB | 677 | 0 | 41 | 14 | 7 | 0 | 4 / 4 | 80 / 42 / 4 / 0 | none | 56364 | `b639b683f0bec84c` |
| `FIGHBM00.RMB-705-building0.json` | FIGHBM00.RMB | 705 | 0 | 0 | 11 | 7 | 0 | 4 / 4 | 80 / 42 / 4 / 0 | none | 56364 | `32e3951c9220aa2f` |
| `FIGHGL00.RMB-106-building0.json` | FIGHGL00.RMB | 106 | 0 | 41 | 14 | 7 | 0 | 2 / 3 | 80 / 42 / 4 / 0 | none | 55286 | `83b4381b25735150` |
| `FIGHGM00.RMB-113-building0.json` | FIGHGM00.RMB | 113 | 0 | 0 | 11 | 7 | 0 | 3 / 3 | 80 / 42 / 4 / 0 | none | 55654 | `403d4ed5e766ea32` |
| `KCANBL00.RMB-714-building0.json` | KCANBL00.RMB | 714 | 0 | 0 | 11 | 9 | 0 | 14 / 9 | 88 / 89 / 11 / 3 | none | 84193 | `d2ca048b95e37786` |
| `KCANGL00.RMB-123-building7.json` | KCANGL00.RMB | 123 | 7 | 0 | 11 | 9 | 0 | 14 / 9 | 88 / 89 / 11 / 3 | none | 84201 | `784ecb474d675077` |
| `KDRAAL00.RMB-379-building15.json` | KDRAAL00.RMB | 379 | 15 | 0 | 11 | 10 | 0 | 14 / 9 | 87 / 89 / 11 / 3 | none | 83674 | `1dbf3b7dd7a2961e` |
| `KDRAAL01.RMB-275-building14.json` | KDRAAL01.RMB | 275 | 14 | 0 | 11 | 10 | 0 | 14 / 9 | 87 / 89 / 11 / 3 | none | 83667 | `0ac3bb1835d2dc92` |
| `KFLAAL00.RMB-791-building0.json` | KFLAAL00.RMB | 791 | 0 | 0 | 11 | 0 | 0 | 11 / 7 | 86 / 87 / 11 / 3 | none | 80067 | `0838c97562961008` |
| `KFLAAL01.RMB-606-building16.json` | KFLAAL01.RMB | 606 | 16 | 0 | 11 | 10 | 0 | 13 / 7 | 86 / 87 / 11 / 3 | none | 81090 | `59809adb0ba0261e` |
| `KHAWBL00.RMB-499-building0.json` | KHAWBL00.RMB | 499 | 0 | 0 | 11 | 11 | 0 | 10 / 6 | 90 / 87 / 12 / 3 | none | 81730 | `96835eb9f7d707fa` |
| `KOWLAL00.RMB-808-building0.json` | KOWLAL00.RMB | 808 | 0 | 0 | 11 | 10 | 0 | 10 / 6 | 87 / 87 / 11 / 3 | none | 80347 | `d00328669d9f1b59` |
| `KOWLAL01.RMB-809-building17.json` | KOWLAL01.RMB | 809 | 17 | 0 | 11 | 12 | 0 | 11 / 8 | 87 / 87 / 11 / 3 | none | 81465 | `0bc1864e283cfd4c` |
| `KRAVAL00.RMB-802-building18.json` | KRAVAL00.RMB | 802 | 18 | 0 | 14 | 12 | 0 | 11 / 6 | 83 / 87 / 11 / 3 | none | 78638 | `d0b2f16c6b5bb598` |
| `KRAVAL01.RMB-472-building2.json` | KRAVAL01.RMB | 472 | 2 | 0 | 11 | 10 | 0 | 11 / 6 | 83 / 87 / 11 / 3 | none | 78626 | `0441603163c1d333` |
| `KROSAL00.RMB-810-building18.json` | KROSAL00.RMB | 810 | 18 | 0 | 11 | 12 | 0 | 14 / 9 | 85 / 88 / 11 / 3 | none | 81789 | `ac7e1608d2fb6cf6` |
| `KROSAL01.RMB-596-building0.json` | KROSAL01.RMB | 596 | 0 | 0 | 11 | 0 | 0 | 14 / 9 | 85 / 88 / 11 / 3 | none | 81788 | `d87c027b113cbdb3` |
| `KSCAAL00.RMB-473-building0.json` | KSCAAL00.RMB | 473 | 0 | 0 | 11 | 0 | 0 | 10 / 8 | 89 / 87 / 12 / 3 | none | 82168 | `d7709d372da5e53f` |
| `KSCAAL01.RMB-412-building19.json` | KSCAAL01.RMB | 412 | 19 | 0 | 11 | 12 | 0 | 10 / 8 | 89 / 87 / 12 / 3 | none | 82175 | `acb431c2791e8fa9` |
| `KWHEGL00.RMB-47-building15.json` | KWHEGL00.RMB | 47 | 15 | 0 | 11 | 7 | 0 | 9 / 6 | 87 / 87 / 12 / 3 | none | 80403 | `155575fdd81cd94b` |

(`BLOCKS.BSA index` is the number in the file's name - the block's index in the retail BLOCKS.BSA, which the pins check
against the player's own file: `test/formats/worldData/mbw_world_packs.test.js`, Rust
`crates/tuo-world/tests/mbw_world_packs_pins.rs`. BuildingType 11 is GuildHall, 14 Temple in DFLocation.BuildingTypes - the two
numbers the files carry, read by `enumOf(BUILDING_TYPES, ...)` either way.)

## What is NOT here - for MB-G

`KHORAL00.RMB-781-building16.json` (80,353 bytes, sha256 `da358e54c2c4d9fe`) and `KHORAL01.RMB-862-building0.json`
(80,349 bytes, sha256 `64d81204126ca051`), the two Knights of the Horn halls. The tree already ships both blocks WHOLE
in `vendor/guilds-overhauled-knights-of-the-horn` (Nexus 1271, the Cities Overhauled Team), and MODS-PLAN section 8
settles the clash for the whole-block vendor: a building record of this pack under a block another vendor replaces
whole would be served from this pack by the door's building arm while the block's own JSON stands from the other, and
the two authors' halls would be spliced. They stay in the shipped bundle (above) and in the mod's extraction folder
(the unpacked download, kept outside this repository); MB-G
(the guilds lane, after this one) decides whether the Horn overhaul or these two interiors stand, and vendors the two
files here if the latter.

## How it is read

The pack's `WorldData/` folder is the world-data door's loose arm, which every vendor already rides (`src/scenes/
modWorldData.js` registers each file by its DFU name behind the vendor's `Enabled`; Rust `crates/tuo-world/src/worlddata/
door.rs` `load_door`). A `<BLOCK>.RMB-<index>-building<n>.json` is WorldDataReplacement.GetBuildingReplacementData's
arm: when the block at that BLOCKS.BSA index is laid, record `n`'s two halves and its building data come from the file
(ReplaceRmbBlockBuildingData), so the hall's interior is the author's the moment the player walks in; the exterior model
list is the record's too. The pack ships ON. Online the world is the ruleset's: a room's server must carry the same
twenty-four files (server.csv row proposed by MB-W).

## Raven Wright (DIRECTIVE 41)

`rw-palette.json` (tools/mbwRwPalette.mjs, `src/systems/packRwPalette.js` worldPackPalette; test-pinned equal) lists the
twenty-four records as `building` kits (block, BLOCKS.BSA index, record, FactionId, BuildingType, Quality, interior
model count) so the RW World lane can open and edit them as the pack's own files (pack kind `world`).
