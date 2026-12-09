# red-lantern-guild - The Red Lantern Guild 2.1 - Harbinger451 (the quest pack, vendored verbatim; adult)

**The Red Lantern Guild 2.1** for Daggerfall Unity 1.1.1, by **Harbinger451** (shipped archive
`The Red Lantern Guild-483-2-1-1775574200.zip`, Nexus mod 483; the bundle `Mods/the red lantern guild.dfmod` carries
GUID `5cef090d-b26d-4c70-8bf8-81a10d2c8059`). The mod's own description: "Red Lantern bawdy houses are opening up all
over the Iliac Bay; providing high-class prostitution to the masses, with profitable behind-the-scenes sidelines in
espionage and blackmail."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## Adult

The author flags every row of the list `X` ("All the quests are flagged X, which means adult, so you must make sure
Player Nudity is ticked ON"). The pack carries that as `adult: true` in `pack.json` (MB-0.3): switched off by default,
read only while the Player Nudity setting (ChildGuard) is on, and online only in a room whose ruleset allows adult
packs (`src/systems/packSwitches.js` `adultPackOff`, the tool's `pack_manifest.py`, the Rust `pack_switches.rs`).
The list's own X gate stands under it.

## What is here - the quests only

| File | sha256 (first 16) |
|---|---|
| the zip, `The Red Lantern Guild-483-2-1-1775574200` | `642c23b781e53175` |
| `Quests/*.txt` (the 24 files concatenated in name order) | `c97dac829ce2a9a8` |
| `Mods/the red lantern guild.dfmod` (NOT vendored here - for MB-G1's record) | `a546ebe545b11c68` |

- `Quests/REDLA000.txt` - `Quests/REDLA022.txt` - the 23 quests, byte for byte; the archive's
  `QuestPacks/Harbinger451/RedLanternGuild Quests/` folder flattened to `Quests/`.
- `Quests/QuestList-RedLanternGuild.txt` - the author's list, verbatim: 23 rows, every one flag `X`, all under guild
  group `GGroup8` (the Red Lantern's own; faction 1300, parent The Prostitutes, social group Underworld). The port's
  list manager files them under guild group 8 today; nothing offers them until the guild exists.
- `RedLanternGuild-ReadMe.txt` - the author's readme, verbatim.

What is NOT here: the bundle `Mods/the red lantern guild.dfmod` and everything in it - `RedLanternGuild.cs`,
`RedLanternMod.cs` (the guild law: ranks by Personality, the services, the bawdy-house conversion), `MARKAA00.RMB.json`
(a whole block) and `MARKAA00.RMB-15-building9.json`, the sign textures `067_13-0`, `067_14-0`, `RedLantSign`, and
`46000.fbx`. Those are lane MB-G1's (MODS-PLAN section 2 `### MB-G`): the guild's faction rows, services and building
through the guilds and world-data doors, the signs as existing art only. The DLL is read, never run. The optional
compatibility bundles (FDA, Lively Cities) are left in the archive.

## What it needs

The guild. Every quest's giver is a Red Lantern questor (`GGroup8`), so until MB-G1 lands faction 1300 and the
guild hall, no NPC offers these; they parse clean today (MB-Q3's pin) and can be started by name. The runtime door is
the quest pack door (`src/scenes/quest/questData.js` over `src/systems/vendorPacks.js` `packQuestEntries`).


## MB-G: the guild, its block and its signs (DIRECTIVE 40, MODS-PLAN row 63)

Out of the shipped bundle `Mods/the red lantern guild.dfmod` (sha256 `a546ebe545b11c68`, GUID
`5cef090d-b26d-4c70-8bf8-81a10d2c8059`, version 2.1), read with the tree's own UnityFS reader
(`tools/guildPackExtract.mjs`) and written byte for byte:

- `WorldData/MARKAA00.RMB.json` (489,644 B, sha256 `40715db02d08ba2a`) - the WHOLE shopping-plaza block, the bawdy house in it.
- `WorldData/MARKAA00.RMB-15-building9.json` (28,471 B, sha256 `cb1f837f7cf9138f`) - the tavern turned guild hall: FactionId
  1300, BuildingType 11 (GuildHall), Quality 12, and the interior's people carrying 1300-1305.
  The mod ships BOTH and so does this pack: the world-data door keys by FILE NAME, so the whole-block arm and the
  building arm are two arms of one door and never collide (`src/formats/worldData/worldDataReplacement.js`).
- `Textures/067_13-0.png`, `Textures/067_14-0.png` (sha256 `1d0859807f7e77be`, `5536fbb98207b9e9`) - the two classic sign records the mod
  re-skins, through the loose-texture door. Byte-identical to Bards And Balladeers' copies: both mods ship the same
  two strips, so whichever pack is on draws the same picture and the two never disagree.
- `Textures/RedLantSign.png` (sha256 `83555c517c835dff`) - the guild's own sign face, record 0 of the pack's picture
  archive 10483 (10000 + the Nexus id, as every vendored pack's named pictures are).
- `The Red Lantern Guild.dfmod.json` - the manifest, verbatim.
- `il/The_Red_Lantern_Guild.il.txt` - every method body of the bundle's DLL as CIL (`tools/ilDump.py`). The DLL is read,
  never run, and is not carried.
- `Factions/RedLanternGuild.json` - the guild's law restated off that IL: the six faction rows exactly as
  `RegisterFactionIds` lays them (1300 The Red Lantern, parent 512 The Prostitutes, sgroup 4 Underworld, ggroup 8,
  allies 42 The Thieves Guild and 129 The Blades, enemy 5 Sanguine, power 40; 1301-1305 its service NPCs at power 20),
  the service each NPC offers exactly as `Services.RegisterGuildService` registers it, the ten rank titles, the ten
  Personality bars (35, 40 ... 80), the ten guild/training skills and every message token.

NOT here: `46000.fbx` - a Unity mesh compiled into the bundle, which the port reads no form of and will not recreate
(ASSET RULE). The sign hangs on Daggerfall's own signboard instead, model 43701, with `RedLantSign` on its face
(`src/world/packSignStandIns.js`).
