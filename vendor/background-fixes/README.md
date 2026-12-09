# background-fixes - Background Question And History Fixes 1.9 (MB-C, DIRECTIVE 40)

**Background Question And History Fixes 1.9** for Daggerfall Unity 1.1.1, by **Harbinger451** (shipped archive
`Background Question And History Fixes-436-1-9-1775058114.zip`, Nexus mod 436; GUID `65b92228-d77e-4bba-bfb2-893c2aecb53d`;
the manifest's ContactInfo is the author's e-mail, kept out of this note). The mod's own description: "Corrects mistakes
and omissions in the Background Questions during Character Creation and in the Character Histories that are accessible
from your Character Sheet in game."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all
mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `Background Question And History Fixes-436-1-9-1775058114` | `7ac0ba10d17afbe6` |
| `Mods/background question and history fixes.dfmod` | `318cc7eaa5bb809e` |
| `src/HistoryFixes.cs` (the bundle's one text asset) | `6b1b6ee160cfabce` |

- `BIOGs/BIOG00T0.TXT` .. `BIOG17T0.TXT` - the eighteen question files, byte for byte from the archive's `BIOGs/`.
  The three dead questions carry consequences now: the criminal method (skill lines `18 +3`, `30 +6` ...), the
  intimate friend (`IT 3 11 2` items), the personal hatred (`r2 -5` reputations); Orcs join the friendlier-with
  question (`4 +12`); the language-skill answers rise from 6 to 12. Every line is the grammar BiogFile.ApplyPlayerEffect
  already applies (`src/systems/biography.js`) - nothing new to parse.
- `src/HistoryFixes.cs` - the bundle's source, verbatim: a `FallbackTextProvider` whose `GetRSCTokens` answers 24
  records with `CreateTokens(formatting, lines...)` - ten class histories (4116-4120, 4122, 4124-4127, JustifyLeft)
  and fourteen answer strings (4164, 4177, 4212, 4213, 4215, 4227, 4230, 4409, 4435, 4443, 4650-4653, Text). The bundle
  carries no DLL: this source is the whole of it.
- `Text/BackgroundFixes_RSC.csv` - that source as a DFU string-table csv, written once by `tools/historyFixesCsv.mjs`
  (`CreateTokens` lays each line as a Text token then the formatting token, then EndOfRecord - TextProvider.cs:271-284 -
  so a JustifyLeft history is `line[/left]` a line and an answer string the bare line, `[/end]` last). The shape the
  author's own Classes Redone and Classes Expanded ship (`ClassesRedone_RSC.csv`); `test/systems/chargenPacks.test.js`
  re-derives it from the source and compares, row for row.
- `background-fixes.dfmod.json` - the manifest, verbatim.

What is NOT here: `BIOGs/Backup BIOGs for use to revert to originals/` (classic's own files, the player's), `Docs/` (the
readme, quoted above), the separate Language Skills Overhaul patch (not in this archive).

## How it reads

The question files come through the pack BIOGs door (`src/systems/packDoors.js` packBiogFiles / biogOverlay, consumed by
`src/systems/chargenPacks.js` and `chargenSession.js` loadBiog: a pack's file before the player's ARENA2, as DFU reads
StreamingAssets/BIOGs first; Rust `crates/tuo-stages/src/loose/biogs.rs`). The csv comes through the pack Text door
(packTextTables: a `<Mod>_RSC.csv` is patched into `Internal_RSC` as the string extenders' `set_Value`/`AddEntry` do,
over the locale's row and the file for every reader - `src/formats/textRsc.js` patchModRscRows; Rust
`crates/tuo-stages/src/loose/text_packs.rs`). The switch is this pack's `Enabled` row (pack.json, on by default).
