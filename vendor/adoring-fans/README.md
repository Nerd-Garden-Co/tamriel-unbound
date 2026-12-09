# adoring-fans - Adoring Fans 1.0 (Harbinger451; its three quests and its list vendored, verbatim)

**Adoring Fans 1.0** for Daggerfall Unity, by **Harbinger451** (shipped archive `Adoring Fans-891-1-0-1734434866.zip`, Nexus mod 891;
a loose quest pack - no bundle, no GUID). The mod's own description: "When you reach a certain rep with commoners, some will become
your fan and want to follow you. Say yes to one and they will accompany you ... potentially forever!"

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

It needs **Quest Actions Extension** (Jagget, 2.0.0). Nothing of that mod is carried: the port restates the actions it uses
(MB-0.5: ReducePlayerHealth, IncreasePlayerHealth, IncreasePlayerFatigue, PlayerLegalReputeIs) and credits Jagget.

## What is here

Every file is the archive's, byte for byte; `QuestPacks/Harbinger451/AdoringFans Quests/` is flattened to `Quests/`.

| File | sha256 (first 16) |
|---|---|
| the zip, `Adoring Fans-891-1-0-1734434866.zip` (22,423 bytes) | `0837cc7d45a00f64` |

- `Quests/ADORINGF01-03.txt` - the three fan quests (a commoner fan, the follower, their comments).
- `Quests/QuestList-AdoringFans.txt` - the list: three Commoners rows, flag 0, minReq 40.
- `Adoring Fans ReadMe.txt` - the archive's readme, verbatim.
- `pack.json` - the pack's declaration (RW20's door): switch on by default.

## What the port found (MB-Q2, 2026-11-29)

All three quests parse. The heal and the motivational speech (`increase player health by 33%`, `increase player fatigue by 44%`, lines 642 and 652)
are MB-0.5's actions and parse. Nine lines per quest match no template and pend (a pending line is a step that silently does
nothing, in DFU without the extension too) - never edited here:
- `player legal repute is lower than -10` / `-40` (lines 619, 622): the author wrote `legal repute` without the hyphen; QAE 2.0.0's
  pattern is `player legal-repute is ...`, so DFU drops the line as well - the follower never leaves over legal rep, there or here.
- `player health is less than 10%`, `player fatigue is less than 10%` (613, 616) and `player current-state is in beast form |
  resting | loitering | arrested | vampire` (625-637): QAE conditions MB-0.5 did not port (reported to the coordinator).
