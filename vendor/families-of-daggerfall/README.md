**DIEP - Families of Daggerfall 1.1** for Daggerfall Unity, by **RosyTheRascal** (shipped archive `Families of Daggerfall-Windows-1053-1-1-2026-06-21T14-59Z`, Nexus mod 1053; GUID `e17d1c80-92f4-4c10-b09c-ccce2280ad93`). The mod's own description: "Adds custom NPC's with their own behavior to Daggerfall's homes as well as a basic day/night cycle". Its manifest depends on `elves & beastfolk - resources`, `diep - rosy's resources`.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): permission is granted for every mod of E:\Mods2.** RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

WHAT IT IS. The bundle ships no C# (the manifest names nine sources compiled into `DIEP - Families of Daggerfall.dll`), so the law was read off the assembly's IL (`il/`, tools/ilDump.py; read, never run) and restated in `src/systems/living/families/` with its Rust twin in `crates/tuo-living/src/families/` (the design notes says every rule with its IL offsets):
- **Window lights by trade** (LightsOutScript::ShouldEnableEmissiveForBuildingType): each building type's windows glow inside its own hours - an alchemist 7-22, an armorer 8-19, a bank 8-17, a bookseller 8-21, a clothier 8-19, a furniture store 6-20, a gem store 8-18, a general store 6-23, a library 8-23, a guild hall 8-23, a pawn shop 8-20, a weapon smith 8-20; temples, taverns and palaces always; houses by the day's three bands (day 8-17, evening 6-8 and 17-18, night otherwise - HandleNewHourEvent).
- **A home's family** (FamilyNameModifier): one surname per home seeded by the building (`<mapId>-<location>-<buildingKey>`): a Redguard surname in the Hammerfell regions, "son of <first name>" in the High Rock regions, a Breton surname elsewhere; the elf and beast flats of archives 1300-1305 get a race first name (Dark Elf 1300, High Elf 1301, Wood Elf 1302, Khajiit 1305) and - the High Elves - one of twelve "of <Summerset town>" surnames.
- **Lights out and the break-in** (LightsOutScript::TurnOutTheLights, PeriodicStealthCheckCoroutine): inside a building outside its trade's hours (houses 18-6, a house for sale always; taverns, temples, palaces never; factions 42, 108 and 77 never) the lamps go out, the music stops and crickets play; in a Residence with no faction a stealth check runs every seven seconds - clamp01(0.5 - Stealth/180 + Luck/1000 + U(-0.1, 0.1)) + 0.1 per tenth-second run, x3.5 + 0.1 with a guard dog about - and a failed check is "You've been caught!", Trespassing then Breaking and Entering, and city guards at the way in; a passed one tallies Stealth.
- **Greetings** (CustomTalkManager::GetGreeting): each resident keeps one of 4 bands by the hash of their display name and greets with a line of it; the same band answers "family" (FamilyMatters) and the player's own openers (PlayerSays).
- **The pickpocket boost** (CustomNPCBridge): Pickpocket raised to 100 while a resident is robbed and put back after - carried as data in the design notes, not ported (the port's crime law is its own).

The three feature switches the mod ships (`BreakInScript`: Enables the break-in script functionality; `LightsOutScript`: Enables the window light schedule functionality; `TalkWindowScript`: Enables custom NPC's w/ family names, disable if using other NPC mods.) change what every player in a room sees and are G keys (DIRECTIVE 47): `families.enabled`, `families.lightsOut`, `families.breakIn`, `families.names` tunables, never a player row.

The tables (`Text/*.csv`, `Key,Value`; a value's lines split on `[/record]`): GreetingsAndSalutations 4 bands, 29 lines; FamilyMatters 4 bands, 26 lines; PlayerSays 4 bands, 29 lines. `%pcf` and `%oth` are Daggerfall's own macros.

- bundle sha256 `aac481ed1ed3a3223a482e76f69b47bbfa0558136f86f312589191b9863fdfef`
- the manifest `Families of Daggerfall - Windows.dfmod` verbatim

What is NOT here: the nine C# sources (not in the bundle), the custom talk window's own textures (Rosy's Resources ships the faces and buttons it draws). Nothing here is run.

| file | bytes | sha256 (first 16) |
|---|---|---|
| `DIEP - Families of Daggerfall.dll` | 122368 | `87f2516f0f84eeb1` |
| `Families of Daggerfall - Windows.dfmod.json` | 1882 | `f615e6f262aa1cf9` |
| `Text/FamilyMatters.csv` | 1844 | `cfecdd15ba686d19` |
| `Text/GreetingsAndSalutations.csv` | 1331 | `1565c980ee581f68` |
| `Text/PlayerSays.csv` | 1279 | `86faa43d066aafcd` |
| `il/DIEP_Families_of_Daggerfall.il.txt` | 839978 | `4ed750f651e988a6` |
| `link.xml` | 913 | `af4f027c1125f7ca` |
| `modsettings.json` | 1336 | `ca4f14051b068981` |
| `pack.json` | 2363 | `9458bb65ba53ddfd` |
