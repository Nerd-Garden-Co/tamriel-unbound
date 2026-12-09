# Skill Books 1.0.8 - Ralzar (MODS2-PLAN row M2-11; DIRECTIVE 42 ruling (c))

**Skill Books 1.0.8** for Daggerfall Unity 0.13.5, by **Ralzar** (shipped archive
`Skill Books-235-1-0-8-1648895327`, Nexus mod 235; GUID `c92d5264-c384-4fbc-886b-bbc695510eaa`; the
manifest's ContactInfo names the Daggerfall Workshop forums). The mod's own description: "Adds books the you
can use to train skills".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Skill Books.dll` (20,480 bytes; the manifest lists five C# files - `SkillBooks.cs`,
`BasicBookItem.cs`, `AdvancedBookItem.cs`, `BasicMagicBookItem.cs`, `AdvancedMagicBookItem.cs` - but the
bundle carries only the compiled script). Four custom items in group 9 (Books): 551 Basic Skill Book and 552
Advanced Skill Book (thirteen titles each, the subject rolled at the mint, a red cover half the time), 553 Tomes
of Arcane Knowledge and 554 Tablet of Arcane Knowledge (three random schools of magic). Using one (with enemies
away, enough Intelligence - 20 / 50 / 50 / 70 by book -, fatigue over 990, a magic book's magicka over a
quarter) spends an hour of game time and tallies skill uses on every subject skill inside the book's band: a
ceiling by the skill's class (primary 70, major 60, minor 50, other 40; +20 for an advanced book, which also
needs the skill at 40), the tally `Range(INT/10 - 1, INT/10 (+5 advanced)) x advancement multiplier`; the book
wears one condition a reading and is gone at zero. A human foe or one of six brutes drops a book on a luck roll
(the mage classes favoured); a bookseller's shelf stocks up to six by its quality.

## What is here

| File | sha256 (first 16) |
|---|---|
| `Mods/skill books.dfmod` (the bundle, not vendored) | `552cab06f559bb59` (26,635 bytes) |
| `Skill Books.dll` | `6f36c94dadb51075` |
| `SkillBooks.dfmod.json` (the manifest, verbatim) | `d624b02e813b8104` |
| `modsettings.json` (the shipped settings, verbatim: `General.ReadingPrompt`) | `c096b0ec173aa3c6` |
| `ItemTemplates.json` (the four rows, verbatim) | `54a9f6bb9ed24f21` |
| `Textures/551_0-0.png` 39x15 | `750af94ad7457e32` |
| `Textures/551_0-0_Red.png` 38x15 | `384e301e5c6a0f15` |
| `Textures/552_0-0.png` 63x23 | `23d996bd5d7fe1e0` |
| `Textures/552_0-0_Red.png` 63x23 | `b90ecc44b920a1be` |
| `Textures/553_0-0.png` 61x31 | `cde2152456817d1e` |
| `Textures/554_0-0.png` 26x24 | `b4dc0a32eae6bb23` |

Every file above is the shipped bundle's (a Unity AssetBundle), read with the tree's own UnityFS reader
(`src/formats/unity/unityBundle.js`) and kept byte for byte - the pictures, which the bundle holds as Texture2D,
are written as PNG at their own size. The DLL is read (`tools/ilDump.py` -> `il/Skill_Books.il.txt`, the port's
law) and never run.

The port's own files beside them:
- `ItemTemplates.tuo.json` - row 557, a Master's Manual (DIRECTIVE 42 (c): the player-authored grade), drawn
  with the mod's red advanced cover under its own archive.
- `Books/SKILLBOOK-*.TXT` + `Books/Mapping/SkillBooksPack.json` - the 28 readable texts (a title page and what
  each book teaches, off the law's own tables; `tools/skillBooksText.mjs` writes them) through MB-B's books
  door; every entry `IsUnique`, so no shelf or loot draw mints a plain book of a skill-book id.
- `pack.json` - the registration (format tuo-pack, kind data, group character); the pack row, the Features
  row and the credit come from it. The rule itself is the ruleset's tunable `skillbooks.ENABLED`
  (DIRECTIVE 47: a whole-mod switch of a gameplay mod is G).

## What the port takes

The loot law and the items 1:1 (`src/systems/skillBooks/skillBookLoot.js`, `skillBookItems.js`;
`crates/tuo-entity/src/skill_books/`), pinned both trees. The READING is rebuilt to the owner's ruling (c) -
EVE Online / Mortal Online style: a book is a plan into a training queue that runs on the clock, each grade capped
(`to` a level by the skill's class - the mod's own ceilings - or `by` points), masters write manuals that train to
70 in three quarters of the grind, every number a tunable (`skillbooks.*`). The design and the server rows are in
`review/PROGRAM-2026-11-23/M2-11-report.md` and the design notes. The mod's `ReadingPrompt`
is the player pref `skillBookPrompt`.

What is NOT taken: the hour-of-tallies reading (replaced by the plan), the two console commands
(`add_BasicSkillBook`, `add_AdvSkillBook`), the dead 553 re-mint branch (see the report's pins).
