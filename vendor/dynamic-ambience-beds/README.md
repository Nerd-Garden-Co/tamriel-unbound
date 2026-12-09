# DIAAMM2.0 Part 1 Dynamic Immersive Ambience 1.1 - Harbinger451 (the playlist vendored, one bed a folder curated, the audio NOT committed)

**DIAAMM2.0 Part 1 Dynamic Immersive Ambience 1.1** for Daggerfall Unity, by **Harbinger451** (shipped archive
`DIAAMM2.0 Part1 Dynamic Immersive Ambience 1185 1.1 2026-06-15T15-26Z Ag88ShMQe.zip`, Nexus mod 1185; loose files, no
bundle, no GUID). The mod's own description, from its readme: "Provides an adaptive and seamless ambient soundtrack to
every situation in game ... this ambient soundtrack is separate from any music in the game ... All dungeon types and
most building interiors have their own ambience, and many will change according to the time of day. Most exterior
ambience will change according to your environs being either urban or wilderness, and again according to the time of
day. Many also change according to the broader climate and, of course, to the weather."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all
mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).** The readme
credits its sources: MisterMoonsugar's Environmental Ambience and Sounds of Daggerfall, Kutsurugi's Dynamic Music
Immersion Playlist ("with permission, whether given tacitly in the mod's permissions or actively by the mod author
themselves") and "freely available ambient sound files downloaded from Youtube, pixabay.com, freesound.org and mixkit.co".

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `DIAAMM2.0 Part1 Dynamic Immersive Ambience 1185 1.1 2026-06-15T15-26Z Ag88ShMQe` | `791d1e6b9039393e` |
| `Sound/DynAmbience/Playlists/DIAAMM2.0Part1Ambience.json` | `9cffd733c64ed584` |

- `Sound/DynAmbience/Playlists/DIAAMM2.0Part1Ambience.json` - the playlist, verbatim: 53 condition rows, each naming
  a folder (MB-0's `src/systems/song/dynamicPlaylists.js` reads them; the first row that holds names the folder).
- `DIAAMM2.0 Part1 Ambience ReadMe.txt` - the author's readme, verbatim.
- `pack.json` - a `sound` pack, on by default.

## The audio: curated, and where it is

The mod ships 207 tracks in 53 folders (438 MB of Ogg Vorbis). The curation keeps ONE bed a folder - the folder's
first numbered background bed - and leaves out the second and third beds and every `_Amb_<thing>` layer (the
eagles, owls, snoring, hushed voices that the mod plays beside the bed): **53 tracks, 170.6 MB on disk, 43
distinct files / 131.8 MB** (the day and night house beds stand in seven folders each, the castle bed in two;
git stores one blob a distinct file, a web build pays the on-disk sum). 154 tracks / 267.5 MB are left out.

That is over the 100 MB line for a committed pack, so the audio is NOT in the repository: it stands, extracted from the
shipped zip untouched, in
the mod extraction folder kept outside this repository, under `_curated\Sound\DynAmbience\` (the extractor script, which
lists every file kept, is kept there too). To stand the beds in a checkout
(the size budget per web build is the owner's call):

```powershell
Copy-Item -Recurse -Force '<extraction folder>\_curated\Sound\DynAmbience\*' '<checkout>\vendor\dynamic-ambience-beds\Sound\DynAmbience\'
```

Without the audio the pack declares its switch and its rules and plays nothing: the folder door passes a rule whose
folder is empty (`src/systems/song/packPlaylists.js` folderFor), so the classic ambience stands.

### Per playlist: kept / left out

| Folder (rule) | Kept | Left out |
|---|---|---|
| `AlchemistOpen` | `AlchemistAmbience.ogg` | - |
| `ArchaeologistsGuild` | `ArchaeologistGuildAmbience.ogg` | - |
| `ArmorerWeaponSmithOpen` | `ArmorerWeaponSmithAmbience.ogg` | - |
| `BankGemClothingStoreOpen` | `BankGemClothingStoreAmbience.ogg` | - |
| `BardsGuild` | `BardsGuildAmbience.ogg` | - |
| `Castle` | `CastleAmbience1.ogg` | CastleAmbience2.ogg (3.4 MB), CastleAmbience3.ogg (3.4 MB) |
| `DarkBrotherhood` | `DarkBrotherhoodAmbience.ogg` | - |
| `DayOvercast` | `OtherWildernessDayOvercast1.ogg` | OtherWildernessDayOvercast2.ogg (2.9 MB), OtherWildernessDayOvercast3.ogg (2.6 MB), OtherWildernessDayOvercastAmb_Eagles.ogg (1.2 MB), OtherWildernessDayOvercastAmb_Ravens.ogg (1.2 MB), OtherWildernessDayOvercastAmb_Wolves.ogg (1.1 MB) |
| `DayRaining` | `OtherWildernessDayRainingAmbience1.ogg` | OtherWildernessDayRainingAmbience2.ogg (2.9 MB), OtherWildernessDayRainingAmb_Crows.ogg (1.1 MB), OtherWildernessDayRainingAmb_Fast_Rider.ogg (1.1 MB) |
| `DaySnowing` | `OtherWildernessDaySnowing1.ogg` | OtherWildernessDaySnowing2.ogg (2.4 MB), OtherWildernessDaySnowing3.ogg (2.3 MB), OtherWildernessDaySnowingAmb_Crow.ogg (1.0 MB), OtherWildernessDaySnowingAmb_Wolves.ogg (1.0 MB) |
| `DesertDay` | `DesertWildernessDaySunnyAmbience1.ogg` | DesertWildernessDaySunnyAmbience2.ogg (3.3 MB), DesertWildernessDaySunnyAmbience3.ogg (3.0 MB), DesertWildernessDaySunnyAmbience_Fly_and_Eagle.ogg (0.8 MB), DesertWildernessDaySunnyAmbience_Hawks.ogg (1.2 MB), DesertWildernessDaySunnyAmbience_Rattlesnake.ogg (1.2 MB), DesertWildernessDaySunnyAmbience_Vultures.ogg (1.1 MB) |
| `DesertNight` | `DesertWildernessNightAmbience1.ogg` | DesertWildernessNightAmbience2.ogg (2.1 MB), DesertWildernessNightAmbience3.ogg (2.7 MB), DesertWildernessNightAmbience_Eagle.ogg (0.6 MB), DesertWildernessNightAmbience_Owl.ogg (0.6 MB), DesertWildernessNightAmbience_Rattlesnake.ogg (1.0 MB), DesertWildernessNightAmbience_Vultures.ogg (0.9 MB) |
| `FightersClosedDay` | `InteriorBuildingDayAmbience.ogg` | InteriorBuildingDayAmbience_Door.ogg (0.3 MB), InteriorBuildingDayAmbience_Hushed_Voices_1.ogg (0.7 MB), InteriorBuildingDayAmbience_Hushed_Voices_2.ogg (0.7 MB), InteriorBuildingDayAmbience_Private_Joke.ogg (0.8 MB), InteriorBuildingDayAmbience_Whistling.ogg (1.1 MB), InteriorBuildingDayAmbience_WoodPigeon.ogg (0.8 MB) |
| `FightersClosedNight` | `InteriorBuildingNightAmbience.ogg` | InteriorBuildingNightAmb_Door_Creaking.ogg (0.5 MB), InteriorBuildingNightAmb_Floorboards_Creaking.ogg (1.4 MB), InteriorBuildingNightAmb_Footsteps_Creaking.ogg (0.9 MB), InteriorBuildingNightAmb_Owl.ogg (1.3 MB), InteriorBuildingNightAmb_Snoring_1.ogg (1.2 MB), InteriorBuildingNightAmb_Snoring_2.ogg (1.0 MB) |
| `FightersOpen` | `FightersAmbience.ogg` | - |
| `GeneralPawnShopOpen` | `GeneralPawnShopAmbience.ogg` | - |
| `HouseDay` | `InteriorBuildingDayAmbience.ogg` | InteriorBuildingDayAmbience_Door.ogg (0.3 MB), InteriorBuildingDayAmbience_Hushed_Voices_1.ogg (0.7 MB), InteriorBuildingDayAmbience_Hushed_Voices_2.ogg (0.7 MB), InteriorBuildingDayAmbience_Private_Joke.ogg (0.8 MB), InteriorBuildingDayAmbience_Whistling.ogg (1.1 MB), InteriorBuildingDayAmbience_WoodPigeon.ogg (0.8 MB) |
| `HouseForSaleDay` | `InteriorBuildingDayAmbience.ogg` | InteriorBuildingDayAmbience_WoodPigeon.ogg (0.8 MB) |
| `HouseForSaleNight` | `InteriorBuildingNightAmbience.ogg` | InteriorBuildingNightAmb_Floorboards_Creaking.ogg (1.4 MB), InteriorBuildingNightAmb_Owl.ogg (1.3 MB) |
| `HouseNight` | `InteriorBuildingNightAmbience.ogg` | InteriorBuildingNightAmb_Door_Creaking.ogg (0.5 MB), InteriorBuildingNightAmb_Floorboards_Creaking.ogg (1.4 MB), InteriorBuildingNightAmb_Footsteps_Creaking.ogg (0.9 MB), InteriorBuildingNightAmb_Owl.ogg (1.3 MB), InteriorBuildingNightAmb_Snoring_1.ogg (1.2 MB), InteriorBuildingNightAmb_Snoring_2.ogg (1.0 MB) |
| `InteriorDungeonCoven` | `InteriorDungeonCovenAmb1.ogg` | InteriorDungeonCovenAmb2.ogg (2.6 MB), InteriorDungeonCovenAmb3.ogg (3.0 MB), InteriorDungeonCovenAmb4.ogg (2.1 MB) |
| `InteriorDungeonGraveyard` | `InteriorDungeonGraveyardAmb1.ogg` | InteriorDungeonGraveyardAmb2.ogg (2.4 MB), InteriorDungeonGraveyardAmb3.ogg (3.0 MB), InteriorDungeonGraveyardAmb4.ogg (2.3 MB) |
| `InteriorDungeonKeep` | `InteriorDungeonKeepAmb1.ogg` | InteriorDungeonKeepAmb2.ogg (3.1 MB), InteriorDungeonKeepAmb3.ogg (2.9 MB), InteriorDungeonKeepAmb4.ogg (2.6 MB) |
| `InteriorDungeonLabyrinth` | `InteriorDungeonLabyrinthAmb1.ogg` | InteriorDungeonLabyrinthAmb2.ogg (2.2 MB), InteriorDungeonLabyrinthAmb3.ogg (3.9 MB), InteriorDungeonLabyrinthAmb4.ogg (2.2 MB) |
| `InteriorDungeonRuin` | `InteriorDungeonRuinAmb1.ogg` | InteriorDungeonRuinAmb2.ogg (2.9 MB), InteriorDungeonRuinAmb3.ogg (3.1 MB), InteriorDungeonRuinAmb4.ogg (2.9 MB) |
| `LibraryBooksellerOpen` | `LibraryBooksellerAmbience.ogg` | - |
| `MagesGuildClosedDay` | `InteriorBuildingDayAmbience.ogg` | InteriorBuildingDayAmbience_Door.ogg (0.3 MB), InteriorBuildingDayAmbience_Hushed_Voices_1.ogg (0.7 MB), InteriorBuildingDayAmbience_Hushed_Voices_2.ogg (0.7 MB), InteriorBuildingDayAmbience_Private_Joke.ogg (0.8 MB), InteriorBuildingDayAmbience_Whistling.ogg (1.1 MB), InteriorBuildingDayAmbience_WoodPigeon.ogg (0.8 MB) |
| `MagesGuildClosedNight` | `InteriorBuildingNightAmbience.ogg` | InteriorBuildingNightAmb_Door_Creaking.ogg (0.5 MB), InteriorBuildingNightAmb_Floorboards_Creaking.ogg (1.4 MB), InteriorBuildingNightAmb_Footsteps_Creaking.ogg (0.9 MB), InteriorBuildingNightAmb_Owl.ogg (1.3 MB), InteriorBuildingNightAmb_Snoring_1.ogg (1.2 MB), InteriorBuildingNightAmb_Snoring_2.ogg (1.0 MB) |
| `MagesGuildOpen` | `MagesGuildAmbience.ogg` | - |
| `NightOvercast` | `OtherWildernessNightOvercastAmb1.ogg` | OtherWildernessNightOvercastAmb2.ogg (2.9 MB), OtherWildernessNightOvercastAmb_Foxes.ogg (1.3 MB), OtherWildernessNightOvercastAmb_Owl.ogg (1.3 MB) |
| `NightRaining` | `OtherWildernessNightRainingAmb1.ogg` | OtherWildernessNightRainingAmb2.ogg (2.9 MB), OtherWildernessNightRainingAmb_Foxes.ogg (1.2 MB), OtherWildernessNightRainingAmb_Rider.ogg (1.2 MB) |
| `NightSnowing` | `OtherWildernessNightSnowingAmb1.ogg` | OtherWildernessNightSnowingAmb2.ogg (2.5 MB), OtherWildernessNightSnowingAmb_Crow.ogg (1.0 MB), OtherWildernessNightSnowingAmb_Owl.ogg (1.0 MB), OtherWildernessNightSnowingAmb_Wolves.ogg (1.0 MB) |
| `OceanCalm` | `OceanCalm.ogg` | - |
| `OceanRough` | `OceanRough.ogg` | - |
| `PalaceClosedDay` | `InteriorBuildingDayAmbience.ogg` | InteriorBuildingDayAmbience_Door.ogg (0.3 MB), InteriorBuildingDayAmbience_Hushed_Voices_1.ogg (0.7 MB), InteriorBuildingDayAmbience_Hushed_Voices_2.ogg (0.7 MB), InteriorBuildingDayAmbience_Private_Joke.ogg (0.8 MB), InteriorBuildingDayAmbience_Whistling.ogg (1.1 MB), InteriorBuildingDayAmbience_WoodPigeon.ogg (0.8 MB) |
| `PalaceClosedNight` | `InteriorBuildingNightAmbience.ogg` | InteriorBuildingNightAmb_Door_Creaking.ogg (0.5 MB), InteriorBuildingNightAmb_Floorboards_Creaking.ogg (1.4 MB), InteriorBuildingNightAmb_Footsteps_Creaking.ogg (0.9 MB), InteriorBuildingNightAmb_Owl.ogg (1.3 MB), InteriorBuildingNightAmb_Snoring_1.ogg (1.2 MB), InteriorBuildingNightAmb_Snoring_2.ogg (1.0 MB) |
| `PalaceOpen` | `CastleAmbience1.ogg` | CastleAmbience2.ogg (3.4 MB), CastleAmbience3.ogg (3.4 MB) |
| `RedLanternGuild` | `RedLanternAmbience.ogg` | - |
| `ShipExterior` | `ShipExteriorAmbience1.ogg` | ShipExteriorAmbience2.ogg (4.1 MB) |
| `ShipInterior` | `ShipInteriorAmbience1.ogg` | ShipInteriorAmbience2.ogg (3.4 MB) |
| `ShopClosedDay` | `InteriorBuildingDayAmbience.ogg` | InteriorBuildingDayAmbience_Door.ogg (0.3 MB), InteriorBuildingDayAmbience_Hushed_Voices_1.ogg (0.7 MB), InteriorBuildingDayAmbience_Hushed_Voices_2.ogg (0.7 MB), InteriorBuildingDayAmbience_Private_Joke.ogg (0.8 MB), InteriorBuildingDayAmbience_Whistling.ogg (1.1 MB), InteriorBuildingDayAmbience_WoodPigeon.ogg (0.8 MB) |
| `ShopClosedNight` | `InteriorBuildingNightAmbience.ogg` | InteriorBuildingNightAmb_Door_Creaking.ogg (0.5 MB), InteriorBuildingNightAmb_Floorboards_Creaking.ogg (1.4 MB), InteriorBuildingNightAmb_Footsteps_Creaking.ogg (0.9 MB), InteriorBuildingNightAmb_Owl.ogg (1.3 MB), InteriorBuildingNightAmb_Snoring_1.ogg (1.2 MB), InteriorBuildingNightAmb_Snoring_2.ogg (1.0 MB) |
| `Tavern` | `TavernAmbience1.ogg` | TavernAmbience2.ogg (3.1 MB), TavernAmbience3.ogg (3.0 MB) |
| `TemperateMountainDaySunny` | `OtherWildernessDaySunnyAmb1.ogg` | OtherWildernessDaySunnyAmb2.ogg (2.5 MB), OtherWildernessDaySunnyAmb3.ogg (2.4 MB), OtherWildernessDaySunnyAmb_Eagle.ogg (1.2 MB), OtherWildernessDaySunnyAmb_Ravens.ogg (1.2 MB), OtherWildernessDaySunnyAmb_Wood_Pigeon.ogg (1.2 MB) |
| `TemperateMountainNightClear` | `OtherWildernessNightAmbience1.ogg` | OtherWildernessNightAmbience2.ogg (3.0 MB), OtherWildernessNightAmb_Bats.ogg (1.4 MB), OtherWildernessNightAmb_Foxes.ogg (1.2 MB), OtherWildernessNightAmb_Owls.ogg (1.2 MB), OtherWildernessNightAmb_Wolves.ogg (1.2 MB) |
| `Temple` | `TempleAmbience.ogg` | - |
| `ThievesGuild` | `ThievesGuildAmbience.ogg` | - |
| `TownDay` | `TownDayAmbience1.ogg` | TownDayAmbience2.ogg (3.4 MB), TownDayAmbience3.ogg (3.9 MB), TownDayAmbience4.ogg (4.3 MB) |
| `TropicalDay` | `TropicalWildernessDayAmbience1.ogg` | TropicalWildernessDayAmbience2.ogg (4.0 MB), TropicalWildernessDayAmbience3.ogg (3.6 MB), TropicalWildernessDayAmbience4.ogg (4.6 MB), TropicalWildernessDayAmbience5.ogg (4.8 MB) |
| `TropicalNight` | `TropicalWildernessNightAmbience1.ogg` | TropicalWildernessNightAmbience2.ogg (4.0 MB), TropicalWildernessNightAmbience3.ogg (4.4 MB), TropicalWildernessNightAmbience4.ogg (4.8 MB), TropicalWildernessNightAmbience5.ogg (4.8 MB) |
| `Underwater` | `UnderwaterAmbience1.ogg` | UnderwaterAmbience2.ogg (2.8 MB), UnderwaterAmbience3.ogg (2.8 MB) |
| `UrbanNight` | `UrbanNightAmbience1.ogg` | UrbanNightAmbience-DrunkSinging.ogg (0.8 MB), UrbanNightAmbience-FootstepsComingGoing.ogg (0.8 MB), UrbanNightAmbience-Laughter.ogg (0.6 MB), UrbanNightAmbience-TavernDoor.ogg (0.7 MB), UrbanNightAmbience-Whispers.ogg (0.9 MB), UrbanNightAmbience-Whistling.ogg (0.6 MB), UrbanNightAmbience2.ogg (1.9 MB), UrbanNightAmbience3.ogg (2.4 MB), UrbanNightAmbience4.ogg (2.1 MB) |
| `VillageDay` | `VillageDayAmbience1.ogg` | VillageDayAmbience2.ogg (3.4 MB), VillageDayAmbience3.ogg (3.3 MB) |

Also left out: the replaced Ambient Weather clips the mod drops in `Sound/` for Neavirunes' Ambient Weather mod
(`Lightning 1.ogg` (0.16 MB), `Lightning 2.ogg` (0.19 MB), `Rain.ogg` (0.69 MB), `Thunder.ogg` (0.26 MB), `Wind.ogg` (0.57 MB)) - that mod is not in the tree.

## The law

- MB-0's rules (`dynamicPlaylists.js` / `crates/tuo-audio-law/src/music/playlists.rs`).
- MB-A2's folder door, state and player (`src/systems/song/packPlaylists.js`, `dynamicState.js`, `dynamicDirector.js`;
  Rust `crates/tuo-audio-law/src/music/dynamic.rs`): the director's merged context read as the mod's condition state
  (StartMenu, Interior = inside a building, BuildingIsOpen, Night, Dungeon, DungeonCastle, Submerged; BuildingType,
  FactionId, DungeonType, ClimateIndex, LocationType, WeatherType, RegionIndex where the scene has them), the first
  rule that holds whose folder has tracks, a track drawn at random (never the same twice running), the next when it
  ends. The bed plays on the sound bus under the music (`src/systems/song/packMusic.js`, through
  `scenes/shared.js` createMusicDirector) - "linked to the Sound volume of the game, not the Music volume", as the
  readme says.
