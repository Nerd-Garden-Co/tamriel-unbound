# Bards And Balladeers 1.4 - Harbinger451 (the 24 ballad books vendored; the guild and quests are later lanes)

**Bards And Balladeers 1.4** for Daggerfall Unity, by **Harbinger451** (shipped archive
`Bards And Balladeers (Windows and Linux)-561-1-4-1766928146.zip`, Nexus mod 561; the bundle
`Mods/bards and balladeers.dfmod` sha256 `4ceab867ef31a5fe`, read with the tree's own UnityFS reader, never run). The
mod's own description (its readme): "Want to be a famous Bard? This mod allows you to play the bard and earn money
performing ballads in taverns and elsewhere. Also, join The Bards Guild and get involved in some epic adventures." Of the
ballads: "The 24 ballads included in this mod (with a few very slight edits by me) were originally intended for the bards
in the game but never used. ... they are also all available from shops and lootpiles etc."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).** The ballads' authors in the files are
Daggerfall's own (Traditional, Callisos the Bard, Morachellis Hag-Husband, Divad the Singer, The Fey ...): the texts are
Bethesda's unused classic ballads, edited slightly by Harbinger451.

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here (MB-B, the books half)

| File | sha256 (first 16) |
|---|---|
| the zip, `Bards And Balladeers (Windows and Linux)-561-1-4-1766928146` | `1433ce057e97ed18` |
| `Mods/bards and balladeers.dfmod` (read, not carried) | `4ceab867ef31a5fe` |
| `Books/Mapping/BardsBooksPack.json` | `7068f0db8e71e6d2` |

- `Books/BalladNumber01.TXT` ... `BalladNumber24.TXT` - the 24 ballads as BOK files, byte for byte (two pages each, three
  for ballads 10 and 15; header prices 0-100 as the author set them - ballads 12 and 13 carry 0 and sell for nothing,
  as in DFU).
- `Books/Mapping/BardsBooksPack.json` - the mod's mapping, verbatim: ids 798760901-798760924, none unique, no globals.

## What is NOT here yet (MODS-PLAN row 08, the quest/guild lanes)

The 12 quests and `QuestList-BardsAndBalladeers` (`QuestPacks/Harbinger451/BardsAndBalladeers Quests/`), the Bards Guild
(faction 1310: ranks by Personality, services, the two guild-hall buildings `FIGHBL00.RMB-677-building7` and
`FIGHAA00.RMB-672-building11`, the sign textures 067_13/14 + BardSign and the sign model 46001.fbx) and the bundle's two
C# scripts. They land in this same folder (`Quests/`, `WorldData/`, `Textures/`, `Models/`, the manifest) when their lanes
run; pack.json's `kind` becomes `quests` then (the quest door reads a pack's `Quests/` whatever its kind).

The books come through the pack books door (`src/systems/packBooks.js`, MB-B) behind this pack's `Enabled` row.


## MB-G: the guild, its quests, its buildings and its sign (DIRECTIVE 40, MODS-PLAN row 08)

From the shipped archive, verbatim: `Quests/BARDS000-011.txt` + `Quests/QuestList-BardsAndBalladeers.txt` (the
`QuestPacks/Harbinger451/BardsAndBalladeers Quests/` folder flattened, as every vendored quest pack's is) and
`BardsAndBalladeers-ReadMe.txt`, the author's readme. `pack.json`'s `kind` is `quests` now, as this README said it
would become.

Out of the shipped bundle `Mods/bards and balladeers.dfmod` (GUID `af5c0fd8-88dd-4ab1-b845-c53aed364041`, version 1.4),
read with the tree's own UnityFS reader (`tools/guildPackExtract.mjs`) and written byte for byte:

- `WorldData/FIGHAA00.RMB-672-building11.json` (52,865 B, sha256 `786981987b38bfe1`) and
  `WorldData/FIGHBL00.RMB-677-building7.json` (88,266 B, sha256 `dbb9feb4a06e0565`) - the two guild halls, houses in a fighters-guild
  block converted: FactionId 1310, the interior's people carrying 1310-1316. MODS-PLAN section 8 checked these against
  Soldier's Luxury's `FIGHBL00-677-building0` / `FIGHAA00-672-building16`: different buildings of the same blocks, no clash.
- `Textures/067_13-0.png`, `Textures/067_14-0.png` (sha256 `1d0859807f7e77be`, `5536fbb98207b9e9`) - the two classic sign records the mod
  re-skins, byte-identical to The Red Lantern Guild's copies (both mods ship the same strips).
- `Textures/BardSign.png` (sha256 `d0596c26bc372e15`) - the guild's own sign face, record 0 of the pack's picture archive 10561.
- `Bards And Balladeers.dfmod.json` - the manifest, verbatim.
- `il/Bards_And_Balladeers.il.txt` - every method body of the bundle's DLL as CIL (`tools/ilDump.py`). The DLL is read,
  never run, and is not carried.
- `Factions/BardsAndBalladeersGuild.json` - the guild's law restated off that IL: the seven faction rows exactly as
  `RegisterFactionIds` lays them (1310 The Bards Guild, parent 511 The Bards, sgroup 0 Commoners, ggroup 12, allies 41
  The Fighters Guild and 40 The Mages Guild, no enemy, power 40; 1311-1316 Instructors / Spell Sellers / Spell Singers /
  Truth Sayers / Seers / Curators at power 20), the service each NPC offers exactly as `Services.RegisterGuildService`
  registers it, the ten rank titles, the ten Personality bars (45, 50 ... 90), the fourteen guild/training skills and
  every message token.

NOT here: `46001.fbx` - a Unity mesh compiled into the bundle, which the port reads no form of and will not recreate
(ASSET RULE). The sign hangs on Daggerfall's own signboard instead, model 43701, with `BardSign` on its face
(`src/world/packSignStandIns.js`).
