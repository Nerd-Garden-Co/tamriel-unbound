# battle-creatures - Jay_H's Battle Creatures 1.00 (Jay_H; its seven quests and its list vendored, verbatim)

**Jay_H's Battle Creatures 1.00** for Daggerfall Unity, by **Jay_H** (shipped archive `Jay_H's Battle Creatures-196-1-00-1622441677.zip`,
Nexus mod 196; a loose quest pack - no bundle, no GUID, no readme). What it does, by its quests: a night merchant at inns sells
imp, gargoyle and daedra summoning gems (amber, emerald and sapphire - Daggerfall's own gem items); low, mid and high battle
creatures answer them.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file is the archive's, byte for byte; the archive's `QuestPacks/BattleCreatures/` folder is flattened to `Quests/`.

| File | sha256 (first 16) |
|---|---|
| the zip, `Jay_H's Battle Creatures-196-1-00-1622441677.zip` (6,448 bytes) | `71e297b8b819ce01` |

- `Quests/battlecreaturesinit.txt` - the InitAtGameStart cycle (the list's one row, membership P).
- `Quests/impgem.txt`, `garggem.txt`, `daedgem.txt` - the three gem lines; `lowlevelbc.txt`, `midlevelbc.txt`, `highlevelbc.txt` - the creatures.
- `Quests/QuestList-BC.txt` - the list.
- `pack.json` - the pack's declaration (RW20's door): switch on by default.

## What the port found (MB-Q2, 2026-11-29)

All seven quests parse headless with no line left unclaimed. The "summoning gems" are the quests' `Item _gemN_ amber|emerald|sapphire`
rows - Daggerfall's own item templates, so no item row is needed (MODS-PLAN's MB-I1 note on row 36 has nothing to add).
