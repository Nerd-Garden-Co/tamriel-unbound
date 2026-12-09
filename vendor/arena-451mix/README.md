# TES Arena 451Mix Music Pack DM And DIAAMM 1.0 - Harbinger451 (twelve tracks vendored, the music lane ported)

**TES Arena 451Mix Music Pack DM And DIAAMM 1.0** for Daggerfall Unity, by **Harbinger451** (shipped archive
`TES Arena 451Mix Music Pack DM And DIAAMM-1093-1-0-1755870657.zip`, Nexus mod 1093; loose files, no bundle, no readme
of its own, no GUID). What it is, from its files: Arena's themes - the main theme ("Tharn's Betrayal"), the combat
theme, the temple, the dungeon, the equipment store, character creation, the ending, the credits, the palace, the
vision - remixed ("451mix") and most of them layered with the DIAAMM ambience of the place they play in, in 27 Dynamic
Music playlist folders.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all
mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).** The tracks
are the author's remixes of Bethesda's Arena music, as the mod ships them.

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `TES Arena 451Mix Music Pack DM And DIAAMM-1093-1-0-1755870657` | `babaadbeeb841d3f` |
| `Sound/DynMusic/UserDefined.txt` (out of Dynamic Immersive Ambience And Music Mix 1.2, Nexus 1087) | `1dca863b93527e6e` |

- `Sound/DynMusic/<Folder>/<track>.ogg` - twelve of the 27 tracks, verbatim (64,103,455 bytes with the table): the
  curation below, plus the two the trailers (DIRECTIVE 50, TRAILER-B) cut on.
- `Sound/DynMusic/UserDefined.txt` - the condition table, verbatim, out of Harbinger451's Dynamic Immersive Ambience
  And Music Mix 1.2 (Nexus 1087, archive 2.16 GB, LEFT for size - MODS-PLAN row 25: "what fits is its
  UserDefined.txt"). The 451Mix pack ships no table of its own: its folders are named for that table's playlists
  (and for Dynamic Music's two built-in folders, `MainMenu` and `Combat`), so the table is the law these tracks play
  under. The DIAAMM readme (`DIAAMM ReadMe.txt`, verbatim) is the table's own documentation.
- `pack.json` - a `sound` pack, on by default (MODS-PLAN section 6: `switch.default` false only where the row says
  "switch off"; row 62 does not - the owner's call to flip).

## Curation (twelve tracks, ~64 MB)

| Folder (rule) | Kept | Left out |
|---|---|---|
| `MainMenu` (built-in: the start menu) | `arena_27_-_main_theme_-_tharn's_betrayal_-_451mix.ogg` (3.3 MB) | - |
| `Combat` (built-in: a fight) | `arena_combat_-_unused_theme_-_451mix.ogg` (5.0 MB) | - |
| `TempleGood` | `arena_temple_451mix_withTempleAmb.ogg` (5.1 MB) | - |
| `TempleNeutral`, `TempleBad` | - | `arena_temple_451mix_withTempleAmb.ogg` x2 (the same file as TempleGood's, 5.1 MB each) |
| `InteriorDungeonGraveyard` | `arena_40_intro_451mix_withInteriorDungeonGraveyardAmb2.ogg` (4.4 MB) | - |
| `ExteriorDungeonKeep` | `arena_evil_451mix_withOtherWildernessNightOvercastAmb2.ogg` (5.1 MB) | - |
| `ExteriorDungeonCoven`, `ExteriorDungeonGraveyard`, `ExteriorDungeonLabyrinth`, `ExteriorDungeonRuin` | - | `arena_evil_451mix_withOtherWildernessNightOvercastAmb2.ogg` x4 (the same file as ExteriorDungeonKeep's, 5.1 MB each) |
| `FightersGuild` | `arena_character_creation_451mix_withFightersAmb.ogg` (5.7 MB) | - |
| `KnightlyOrders` | `arena_ending_451mix_withFightersAmbience.ogg` (5.6 MB) | - |
| `ArmorerWeaponSmith` | - | `arena_equipment_store_withArmorerWeaponSmithAmb.ogg` (6.6 MB) |
| `OtherTownDaySunny` | `arena_27_main_451mix_withOtherTownDaySunnyAmb2.ogg` (4.3 MB) | `arena_palace_451mix_withOtherTownDaySunnyAmb3.ogg` (4.5 MB) |
| `OtherTownDayOvercast` | `arena_credits_451mix_withOtherTownDayOvercastAmb3.ogg` (6.0 MB; TRAILER-B: the sailing trailer's Abecean leg) | `arena_27_main_451mix_withOtherTownDayOvercastAmb2.ogg` (5.2 MB) |
| `OtherTownDayRaining` | - | `arena_27_main_451mix_withOtherTownDayRainingAmb1.ogg` (5.0 MB), `arena_credits_451mix_withOtherTownDayRainingAmb2.ogg` (5.3 MB) |
| `OtherTownDaySnowing` | - | `arena_27_main_451mix_withOtherTownDaySnowingAmb1.ogg` (4.9 MB), `arena_credits_451mix_withOtherTownDaySnowingAmb2.ogg` (5.1 MB) |
| `OtherUrbanNight` | `arena_vision_451mix_withOtherUrbanNightAmb4_edit.ogg` (6.2 MB) | - |
| `OtherWildernessDaySunny` | `arena_character_creation_451mix_withOtherWildDaySunAmb2.ogg` (5.7 MB) | - |
| `OtherWildernessDayOvercast` | - | `arena_character_creation_451mix_withOtherWildDayOverAmb1.ogg` (6.2 MB) |
| `OtherWildernessNight` | `arena_dungeon_3_451mix_withOtherWildernessNightAmb2.ogg` (7.6 MB; TRAILER-B: the race's night and vet gate) | - |
| `OtherWildernessNightOvercast` | - | `arena_dungeon_3_451mix_withOtherWildNightOverAmb2.ogg` (7.9 MB) |

The 27 tracks are 139 MB; the twelve kept are 64.1 MB. Where a folder is left empty the folder door passes its rule
over and the classic song plays (`src/systems/song/packPlaylists.js` folderFor) - so a temple that is not Good, a
dungeon exterior that is not a Keep, an overcast town, hear Daggerfall's own music. To ship more, copy the folders
out of the mod's own extracted download (its `Sound\DynMusic\` folder)
into `Sound/DynMusic/` here - no code changes.

## The law

MB-0's rules (`dynamicPlaylists.js` rulesFromUserDefined) over the table; MB-A2's folder door, state and player
(`src/systems/song/packPlaylists.js`, `dynamicState.js`, `dynamicDirector.js`; Rust `crates/tuo-audio-law/src/music/
dynamic.rs`) name the folder for the director's context, and the music lane (`src/systems/song/packMusic.js`) plays
the track through the music service as a song of its own name (`music.js` registerTrack: the same fade-out-then-in,
the same commit before the decode as a replacement track), the classic SongManager's pick held while it stands and
forced back the frame no folder holds. `MainMenu` plays at the start menu's `startMenu` word and `Combat` at the
host's `combat` word - both are words the hosts do not yet hand the director (MB-A's report, `## world.js queue`).
