# temples-and-templar-orders - Temples and Templar Orders 1.5 (AzimovHaas; its 36 quests and two lists vendored, verbatim)

**Temples and Templar Orders 1.5** for Daggerfall Unity, by **AzimovHaas** (the author is named in the pack's own list headers,
"AzimovHaas Quest Pack"; shipped archive `Temples and Templar Orders 1.5-137-1-5-1707064204.zip`, Nexus mod 137; a loose quest
pack - no bundle, no GUID, no readme). What it does, by its lists: temple and templar-order quests (cultist apprehension,
promotions) for every holy order, and a miscellaneous elemental line.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file is the archive's, byte for byte; the archive's `Temples & Templar Orders/Temples/` and `.../Misc/` folders are
flattened together into `Quests/` (no name clashes between them).

| File | sha256 (first 16) |
|---|---|
| the zip, `Temples and Templar Orders 1.5-137-1-5-1707064204.zip` (97,230 bytes) | `7305ece3370111ae` |

- `Quests/TEMPLE1-15.txt`, `TEMPLEA1-2, D1-2, J1-2, K1-2, R1-2, S1-2, T1-2, Z1-2.txt` - the 31 temple quests.
- `Quests/MISCELSTART, MISCELAIR, MISCELEARTH, MISCELFIRE, MISCELWATER.txt` - the elemental line.
- `Quests/QuestList-Temples.txt` (31 HolyOrder rows) and `Quests/QuestList-Misc.txt` (MISCELSTART under InitAtGameStart and again
  under NonMemberGuild with the four elements).
- `pack.json` - the pack's declaration (RW20's door): switch on by default.

## What the port found (MB-Q2, 2026-11-29)

All 36 quests parse with no line left unclaimed. `QuestList-Misc.txt` files five rows under the group `NonMemberGuild`, which is no
FactionFile guild or social group: QuestListsManager drops such a row silently (DFU's own "TODO other groups"), so the four
elemental quests are reachable only through MISCELSTART's InitAtGameStart row, there and here. Never edited.
