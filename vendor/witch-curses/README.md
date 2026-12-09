# witch-curses - Witch Curses: Vampirism And Lycanthropy 1.3 (Harbinger451; its nine new quests and its list vendored, verbatim)

**Witch Curses 1.3** for Daggerfall Unity, by **Harbinger451** (shipped archive `Witch Curses-690-1-3-1762360726.zip`, Nexus mod 690;
a loose quest pack - no bundle, no GUID). The mod's own description: "Witch Covens will curse you randomly with vampirism or
lycanthropy upon quest failure, or you can pay them upfront to grant the curse of your choice. Plus other new quests and
improvements."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

It needs **Quest Actions Extension** (Jagget, 2.0.0). Nothing of that mod is carried; the port restates the actions it has
(MB-0: PlayerPossesses, PlayerHandsover) and credits Jagget.

## What is here

Every file is the archive's, byte for byte; `QuestPacks/Harbinger451/WitchCurses Quests/` is flattened to `Quests/`.

| File | sha256 (first 16) |
|---|---|
| the zip, `Witch Curses-690-1-3-1762360726.zip` (60,025 bytes) | `09bd14468e542cb0` |

- `Quests/WITCH000-008.txt` - the three curses (2,500 gold at rep 20), the cure (5,000 gold at rep 10), five fetch quests.
- `Quests/QuestList-WitchCurses.txt` - the list: nine Witches rows, flag 0.
- `WitchCursesReadMe.txt` - the archive's `WitchCursesReadMe .txt` (its name carries a space before the extension; dropped here, the
  bytes untouched).
- `pack.json` - the pack's declaration (RW20's door): switch on by default.

## What is NOT here

The archive's `Quests/Q0C00Y01, Q0C00Y03, Q0C00Y04, Q0C00Y06, Q0C00Y07, Q0C00Y08, Q0C0XY02, Q0C10Y00, Q0C20Y02, Q0C4XY04.txt` - the
author's edits of ten vanilla witch quests (quest failure curses the player: `infect player as vampire|werewolf|wereboar` on the
failure tasks, the quest items made permanent, dialogue and log entries tidied) - and `Quests/Backup Witch Quests/` (his copies of
the vanilla files; six are byte-identical to `vendor/dfu-quests`, four differ from DFU's current text by a few lines of dialogue).
A same-named replacement of DFU's own quests is MB-Q4's merge (with the port's questPatches.js laid over), not this pack's.

## What the port found (MB-Q2, 2026-11-29)

All nine quests parse. One line in each of WITCH000-002 (line 89, `infect player as vampire|werewolf|wereboar`) matches no
template and pends: QAE 2.0.0's InfectPlayer action is not ported (reported to the coordinator) - so the bought curse is paid
for and not yet given. Never edited here.
