# classes-expanded - Classes Expanded 1.8 (MB-C, DIRECTIVE 40)

**Classes Expanded 1.8** for Daggerfall Unity 1.1.1, by **Harbinger451** (shipped archive `Classes Expanded-462-1-8-1775412639.zip`,
Nexus mod 462; GUID `d4e33a91-f2dc-40b7-a42d-617cd47af797`; the manifest's ContactInfo is the author's e-mail, kept out
of this note). The mod's own description: "Adds 16 new Classes to choose from during Character Creation. Some taken from
later TES games, adapted for Daggerfall and buffed, others are based on my fav custom classes."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all
mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `Classes Expanded-462-1-8-1775412639` | `2c574044b39793ba` |
| `Mods/classes expanded.dfmod` | `8c2406932e023440` |
| `Classes Expanded.dll` (read, never run; not carried) | `2e5f07a9768d1722` |

- `GameFiles/arena2/CLASS18.CFG` .. `CLASS34.CFG` - seventeen career files, byte for byte: Shadowblade, Druid, Wizard,
  Witch, Cultist, Pilgrim, Agent, Swashbuckler, Scout, Witchhunter, Crusader, Cleric, Bountyhunter, Necromancer, Pugilist,
  Courtesan (18-33), and CLASS34 - a second Necromancer the author ships because DFU keeps the LAST CLASS file as the
  custom class's slot (classic's own CLASS18.CFG is a Knight copy for the same reason). The port lists 18-33 and treats
  34 as that filler (`packClassIndices`), exactly as classic's 18 is never listed.
- `BIOGs/BIOG18T0.TXT` .. `BIOG33T0.TXT` - the sixteen question files, byte for byte, mixed from the default classes'
  with the Background Question And History Fixes consequences; the Witch, Cultist and Necromancer align with Daedric
  factions in the worship question.
- `Text/ClassesExpanded_RSC.csv` - the descriptions 2118-2133 and the histories 4135-4149 (31 records; the Shadowblade's
  history is classic's unused 4134, the Arena-import backstory, read from TEXT.RSC as it stands).
- `Text/ClassesExpanded_Strings.csv` - the sixteen class names as `Internal_Strings` keys (the localized name a class row
  reads; English answers the name itself).
- `il/ClassesExpanded.il.txt` - the 7 KB DLL's IL (`tools/ilDump.py`): `Awake` calls `LoadCsvStrings("ClassesExpanded_Strings.csv")`
  into `Internal_Strings` and `LoadRscStrings("ClassesExpanded_RSC.csv")` into `Internal_RSC`, StringTableCSVParser's regex
  and `set_Value` / `AddEntry` on the live tables. The whole script.
- `classes-expanded.dfmod.json` - the manifest, verbatim.

What is NOT here: the DLL itself, `Docs/` (the readme, quoted above), the separate Language Skills Overhaul patch (not
in this archive).

## How it reads

The careers come through the class-file overlay door and are APPENDED to the chargen list after the classic eighteen
(`src/systems/chargenPacks.js` appendedClassIndices, `chargenSession.js` loadCareers; Rust `crates/tuo-stages/src/loose/classes.rs`
class_list): a pack class carries its index (18-33) as the character document's classIndex, so its description is
TEXT.RSC 2100+index, its history 4116+index and its question file BIOG<index>T0 - all from this pack. The question files
come through the pack BIOGs door, the csvs through the pack Text door (README of `background-fixes`). Off by default
(pack.json): these classes are buffed past the default ones. What the port gives a pack class beyond its file is the
port's own law, pinned as it stands: the starting kit of the last classic class (startingGear.js clamps the index to
the Knight's row), no starting spells (STARTING_SPELL_SETS has no row), the class-questions path never lands on one
(CLASSES.DAT names 0-17). Online the ruleset's class rows are the authority (`manifest/server.csv`, proposed).
