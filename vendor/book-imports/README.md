# Book Imports 0.1 - author not named in the archive (Nexus 299) (129 of 131 books vendored, curated)

**Book Imports 0.1** for Daggerfall Unity, by an **author not named in the archive (Nexus 299)** (shipped archive
`Book Imports-299-0-1-1659117340.zip`; loose files, no bundle, no readme and no GUID - the author's name is on the Nexus
page, which this record did not read). What it does, from its files: 131 books from An Elder Scrolls Legend: Battlespire
(8) and The Elder Scrolls III: Morrowind (123), each a BOK file with a mapping entry giving it a Daggerfall book id, so
they turn up on booksellers' shelves and in loot like the classic ninety-two.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).** The texts themselves are Bethesda Softworks'
(Battlespire 1997, Morrowind 2002), carried as the mod carries them.

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `Book Imports-299-0-1-1659117340` | `5358c389b569d2a8` |
| the archive's `Books/Mapping/BattlespireBooks.json` (rewritten here, see below) | `a1659e0721ef9bb2` |
| the archive's `Books/Mapping/MorrowindBooks.json` (rewritten here, see below) | `4b86b9ae7d1d987d` |

- `Books/*.TXT` - 129 books as BOK files, byte for byte.
- `Books/Mapping/BattlespireBooks.json` (8 entries) and `MorrowindBooks.json` (121) - the mod's mappings REWRITTEN:
  the archive's files omit the comma after every `Title` line (DFU's FullSerializer reads past it; strict JSON, Vite and
  serde do not), so they are re-emitted as strict JSON with the same `Name`, `Title`, `ID`, `IsUnique`, `WhenVarSet`
  values, and with the two flagged rows removed. Nothing else changed; `LORE.md` records every row.
- `LORE.md` - the curation: one row per file in the archive with its mapping title, header author, canon source, era /
  subject, writing date and status.

## What is NOT here

- Flagged under the owner's rule (anything written after 3E 405 is flagged, not shipped): `LADYBENO.TXT` (Lady Benoch's
  Words and Philosophy - its text dates the Calaxes affair to 3E 498) and `QABOOK.TXT` (the mod's own QA fixture, not a
  book). Their mapping rows are out.
- `MEME.TXT` and `TESTBOOK.TXT` - test files no mapping names; never books.
- `UninstallBIIB.bat` and its lists (`Books/books.txt`, `Books/Mapping/jsons.txt`), `Books/.gitignore` - left in the
  archive, never run.

The books come through the pack books door (`src/systems/packBooks.js`, MB-B) behind this pack's `Enabled` row: the
mappings register the ids, the shelf and loot draws include them (`ARKENEMY` waits on global 12, `ARCTURIA` on 36, as
mapped), the item shows the mapping's title, the reader opens the BOK file.
