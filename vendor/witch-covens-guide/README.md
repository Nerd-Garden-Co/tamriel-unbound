# An Adventurer's Guide to Witch Covens 1.3 - Harbinger451 (one book, vendored verbatim)

**An Adventurer's Guide to Witch Covens 1.3** for Daggerfall Unity, by **Harbinger451** (shipped archive
`An Adventurer's Guide to Witch Covens-697-1-3-1747406905.zip`, Nexus mod 697; loose files, no bundle and no GUID).
The mod's own description (its readme): "Simply adds a new book to the game that helps you locate those notoriously
difficult to find Witch Covens. That's it."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `An Adventurer's Guide to Witch Covens-697-1-3-1747406905` | `b55400d49c5b2173` |
| `Books/WitchCovens.txt` | `be0b79f0ace42a1d` |

- `Books/WitchCovens.txt` - the book, a BOK file (title "Witch Covens of the Iliac Bay: An Adventurer's Guide", author
  Necronymus Bosch, header price 100, seven pages), byte for byte.
- `Books/Mapping/WitchCovensPack.json` - the mod's mapping, verbatim: id 798760925, not unique, no global.
- `Text/Books/WITCHCOVENS-LOC.txt` - the author's localised text of the same book (DFU's `-LOC` form, added in 1.1 "for
  easy translation"). Carried as the translators' source; the port's English reads the BOK file (systems/localizedBook.js:
  a translation's pack holds its `-LOC` books), so this file is not read by the game.
- `Docs/` (the readme) is not carried; its words are quoted above.

The book comes through the pack books door (`src/systems/packBooks.js`, MB-B): the mapping registers the id, the shelf
and loot draws include it, the item shows the mapping's title, the reader opens the BOK file. The switch is this pack's
`Enabled` row (pack.json); off, the book is not registered.
