# The Stud Lore 1.0 - Tamriel Unbound's own (twelve breadcrumb books, generated)

Author: Tamriel Unbound (Nerd-Garden-Co) - the project's own writing, as `pack.json` says.

**Own work (lane ER-3, 2026-11-29; DIRECTIVE 43, ENDURANCE-PLAN row ER-3), under the project's MIT licence.** No
permission is needed: nothing here is another author's. The design (owner-docs/ENDURANCE-RACING-DESIGN-2026-11-29.md,
"Lore breadcrumbs") asks for ancient stud books in ruins, a bard's song and carvings near a legendary herd, each giving
one condition of a secret formula in riddle form; this pack is those twelve books.

## What is here

- `Books/STUDLORE-<SPEC>.TXT` - twelve BOK files (the game's own book format, `src/formats/bookFile.js`), written by
  `tools/studLoreBooks.mjs` from the rows in `src/systems/endurance/loreBooks.js` through `src/systems/portBooks.js`'s
  encoder. Each is a title page and one riddle page; the header price is the `endurance.lore.BOOK_PRICE_GOLD` tunable.
  Regenerate after editing the rows: `node tools/studLoreBooks.mjs` (PowerShell, clone root); `--check` compares.
- `Books/Mapping/StudLore.json` - the mapping MB-B's books door reads (`src/systems/packBooks.js`): ids
  798761001-798761012 (SPECS order in `src/systems/endurance/secretSpecs.js`), never unique, no global.

The riddle text is ER-3's; the owner rewrites any of it in `loreBooks.js` and regenerates (OWNER-HANDOFF-CONTENT's
port-book rule: the carrier is the row, the prose is the owner's). The four specs after the design's eight
(Marshlight, Oakheart, Fordwarden, Duneshadow) are ER-3's defaults, named in ER-3-report.md's Open questions.

## The switch

`switch.default` is **false**: the books are part of the endurance racing mode, which is built, wired, tested and
held under the id `endurance-racing`; the pack is lifted together with the mode. The key is
G under DIRECTIVE 47 (content visibility) - a ruleset row, not a player's; MODSET-1 moves it with the rest.

## Where the books are found

The design places them in ruins, taverns and at the wild herds; the placement (loot tables, shelves, a bard's
repertoire, a carved stone at a legendary herd's range) is ER-4/ER-9's host work. Until then the door registers the
ids and the shelf/loot draws may reach them like any pack book.
