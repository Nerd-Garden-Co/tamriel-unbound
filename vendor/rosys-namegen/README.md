# Rosy's NameGen 0.8.5 + No Special Characters 1.0 - RosyTheRascal (Nexus 938) (the four name-bank files vendored, switched on)

**Rosy's NameGen 0.8.5** for Daggerfall Unity, by **RosyTheRascal** (the mod's title names her; the archives carry no
readme, no bundle and no GUID - the author's page is Nexus 938, which this record did not read), with the page's two
optional spellings. Four shipped archives, one loose `NameGen.txt` each: `Rosy's NameGen - Jel Argonians`, `Rosy's NameGen
- Tamrielic Argonians` (0.8.5), `No Special Characters - Jel Argonians`, `No Special Characters - Tamrielic Argonians`
(1.0). What they do, from their files: Rosy's own name banks for every race in DFU's `NameGen.txt` format (Breton,
Redguard, Nord, Dark Elf, High Elf, Wood Elf, Khajiit, the three monster banks), with ARGONIAN names in the Imperial bank
- the bank Daggerfall hands Argonians (NameHelper.cs:50, "Imperial names appear where one would expect Argonian names").
The Jel file carries the Jel tongue (Wumee-wan, Teela-zis), the Tamrielic file the translated forms (Hides-in-old-pools,
Sleeps-in-the-moonlight); the two files differ in that bank alone. The No Special Characters files are the same banks
with the accented Breton parts respelled in plain ASCII (maël/wë/eña/anwë/ilwë/endë -> maeel/wee/egna/anwee/ilwee/endee)
and differ from their accented twins in those six parts alone.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): E:\Mods2 - permission granted for every mod,
recorded as DIRECTIVE 40's packs were. RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the rar, `Rosy's NameGen - Jel Argonians-938-0-8-5-1739973814` (2,697 bytes) | `aa2b70454901d38e` |
| the rar, `Rosy's NameGen - Tamrielic Argonians-938-0-8-5-1739973724` (2,806 bytes) | `fd73545f66e6fc1e` |
| the rar, `No Special Characters - Jel Argonians-938-1-0-1761598609` (2,661 bytes) | `2424047289a60d6a` |
| the rar, `No Special Characters - Tamrielic Argonians-938-1-0-1761598576` (2,760 bytes) | `791034d2de843e3e` |
| `Text/NameGen.txt` (Rosy's Jel, 27,949 bytes) | `e1161c9968123644` |
| `Text/NameGen-tamrielic.txt` (Rosy's Tamrielic, 28,289 bytes) | `3aad4989a4f6aab4` |
| `Text/NameGen.ascii.txt` (No Special Characters Jel, 27,949 bytes) | `5a251cf3589eee3d` |
| `Text/NameGen-tamrielic.ascii.txt` (No Special Characters Tamrielic, 28,289 bytes) | `334f8c092bdfbe76` |

Each archive's one file is copied byte for byte; only the file NAME changes, so that MB-B's door (`Text/NameGen.txt`,
`src/systems/packNames.js`) finds the primary and the law beside it finds the others: `NameGen-<variant>.txt` is a second
member of the same bank set, `NameGen[-<variant>].ascii.txt` is that file's plain-ASCII twin. Nothing in the archives is
run; nothing else is in them.

## How the four files stand together (DIRECTIVE 42 f, MODS2-PLAN row M2-1)

- PRIMARY: `NameGen.txt` (Rosy's Jel) is the pack's bank set, through the same door as `names-of-tamriel` (the two
  exclude each other in `pack.json`; this one ships ON, that one OFF).
- ONE ARGONIAN POOL: the Tamrielic file is a second member. At load the law finds the banks the two members differ in
  (the Imperial bank, and only that one - pinned) and draws EACH NAME of those banks from one member or the other on
  DFRandom's own stream: one extra roll, `rand() % 100 < characters.names.pool.baseWeight` (50) takes the Jel member,
  else the Tamrielic. Every other bank draws as before, with no extra roll, so Breton, Nord and the rest keep DFU's
  exact stream. `src/characters/namePool.js`; Rust `tuo_characters::people::name_pool`.
- THE FALLBACK: a name made from the primary is shown with its accents when the active font can show every glyph of it,
  and respelled from the No Special Characters twin when it cannot. The twin is not drawn a second time: the law
  derives a FOLD TABLE from the two files at load (the parts that differ, aligned set by set and index by index, give
  `ë -> ee`, `ñ -> gn`, pinned) and folds the one name through it. The classic FONT000x arm (DFU's Encoding.ASCII fold,
  `ui/text.js` asciiFold + hasGlyph) can show no code above 127, so under it every accented name folds; a locale's or
  a UI pack's SDF face (text.js's SDF arm, Latin-1 seeded) shows them, and the host tells the law which arm stands
  (`setNameGlyphCoverage`). The arm is read once a session, with the banks (L10N3f: a name is a KEY and is made again
  from its seed each time it is shown). `src/characters/nameGlyphs.js`; Rust `people::name_glyphs`.
- ONLINE the server generates every name, so the switch reaches offline names only until the ruleset ships the same
  banks and pool weight (the server row in M2-1's report, one row with MB-0/MB-B's); the fold is a display-time law the
  client applies to any name, so an online name a client's font cannot show folds the same way.
