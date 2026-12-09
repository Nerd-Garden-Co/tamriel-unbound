# classes-redone - Classes Redone 1.8 (MB-C, DIRECTIVE 40)

**Classes Redone 1.8** for Daggerfall Unity 1.1.1, by **Harbinger451** (shipped archive `Classes Redone-446-1-8-1775137588.zip`,
Nexus mod 446; GUID `7f5f7572-a9f7-412d-bfd9-1413272fef38`; the manifest's ContactInfo is the author's e-mail, kept out
of this note). The mod's own description: "Buffs the default Classes, not only to make them more playable, but to toughen
the Human Enemy NPCs and make them more of a challenge to your maxed out Custom Class PC."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all
mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `Classes Redone-446-1-8-1775137588` | `65d4296b8652a9cc` |
| `Mods/classes redone.dfmod` | `ee1f1add0158d7e3` |
| `Classes Redone.dll` (read, never run; not carried) | `59afab3f55fa851a` |

- `GameFiles/arena2/CLASS00.CFG` .. `CLASS17.CFG` - the eighteen rebalanced career files, byte for byte (74-byte
  DFCareer records: Mage 10 hit points a level up from 6 at x1.45 levelling, Barbarian 23 down from 25, Knight 20 ...).
- `Text/ClassesRedone_RSC.csv` - the bundle's text asset, verbatim: the eighteen class descriptions 2100-2117 as the
  importer's markup (`[/center]` rows, `[/end]`).
- `il/ClassesRedone.il.txt` - the 7 KB DLL's IL (`tools/ilDump.py`): `Awake` calls `LoadRscStrings("ClassesRedone_RSC.csv")`,
  which parses the csv with StringTableCSVParser's own regex and `set_Value`s / `AddEntry`s each row on the live
  `Internal_RSC` table. That is the whole script - a data mod with a string extender.
- `classes-redone.dfmod.json` - the manifest, verbatim.

What is NOT here: the DLL itself, `GameFiles/arena2/_Backup CLASS files/` (classic's own CLASS00-18, the player's),
`Docs/` (the readme, quoted above).

## How it reads

The career files come through the class-file overlay door (MB-0's `packClassFiles` / `classFileOverlay` in
`src/systems/packDoors.js`; consumed by `src/systems/chargenPacks.js` and `chargenSession.js` loadCareers / classBytes: a
pack's CLASS<NN>.CFG before the player's ARENA2, as DFU reads a loose GameFiles copy first; Rust
`crates/tuo-stages/src/loose/classes.rs` class_bytes / class_list). The csv comes through the pack Text door into
`Internal_RSC` (`src/formats/textRsc.js` patchModRscRows; Rust `loose/text_packs.rs`). Off by default (pack.json): a
rebalance the player chooses. Online the ruleset's class rows are the authority (`manifest/server.csv`, proposed).
The human enemy classes' buff rides the same files once the foe pool reads the overlay (MB-C report, Left).
