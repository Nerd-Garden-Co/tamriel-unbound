# main-quest-definitive - Main Quest Definitive Edition (MB-Q4, DIRECTIVE 40)

**Main Quest Definitive Edition 1.25** for Daggerfall Unity, by **Jehuty** (Jay_H; shipped archive `Main Quest Definitive Edition-915-1-25-1742246509.zip`, Nexus mod 915; a loose-file mod, no bundle and no GUID). The mod's own description (its Nexus page's words, as the plan recorded them): the main quest fixed and expanded - "Missing Prince [Definitive]". **Merged with the same author's The Tale Continues 1.21** (shipped archive `The Tale Continues-913-1-21-1736266621.zip`, Nexus mod 913), whose loose `Quests/S0000001.txt`, `S0000004.txt` and `S0000020.txt` are its edition of three of these chapters - the owner's pick (MODS-PLAN row 38: "owner's pick for S0000001/4/20"; row 64).

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

What is here: the archive's loose `Quests/` folder, 24 scripts, verbatim (LF, no BOM, as shipped) - with three of them The Tale Continues' edition (below). What is NOT here: `Quests/MQ Backup.zip` (the author's copy of DFU's own texts - `vendor/dfu-quests` is the port's record of those); nothing else was in the archive. No Rush Main Quest (Nexus 53, the same author, MODS-PLAN row 44) is NOT vendored: it is the earlier edition of the same files and is superseded by this one (LEAVE).

## The merge (38 + 64)

The Tale Continues edits three of the Definitive Edition's scripts to start its own six quests (`vendor/the-tale-continues`). Each of its three files is the Definitive Edition's text plus the lines below; the three vendored files are The Tale Continues' bytes (sha256 first 16: S0000001 `ae201d5a96a9f5fa`, S0000004 `23fb76597e92753f`, S0000020 `b9465573c10b5fe4`; the Definitive Edition's own were `1bb1218cace3b5cc`, `c65e65dd4f556ff1`, `95dc0d1ca33e0f51`). Every hunk, `diff -u <38> <64>`:

- `S0000001.txt` (line 381), task `_S.17_`: `start quest 17 17` is followed by a new line `    start quest TTClhotun1` (four spaces, where the script's own lines use a tab - the parser trims either). Nothing else differs.
- `S0000004.txt` (line 40), message 1000's letter: `<ce>                     and a response from _necs_.` becomes `<ce>                      and a response from _necs_.` - one more space of centring, the only line the two editions DISAGREE on; The Tale Continues' stands (the owner's rule: 64 is the later edition for these three files; by the files' own dates 38's S0000004 is 2025-01-07 08:12 and 64's 09:13, so 64 is also the later text here).
- `S0000004.txt` (line 203), task `_S.09_`: `start quest 21 21` is followed by `    start quest TTCmorgiah1`.
- `S0000004.txt` (line 220), task `_letterdelay_`: `start quest 21 21` is followed by `    start quest TTCmorgiah1`.
- `S0000020.txt` (line 153), task `_S.06_`: `start quest 988 988` is followed by `    start quest TTCmynisera`.

The four `start quest TTC*` lines name quests `vendor/the-tale-continues` carries. With that pack off, each is a `start quest` of a name the machine does not hold: the machine logs it and the chapter goes on (DFU's QuestMachine does the same), so this pack declares no `switch.requires` on it - the main quest must never go off because a side pack did.

## The port's patches, re-laid

`src/systems/quest/questPatches.js` is applied to a pack's quest by name as the pack is read (`scenes/quest/questData.js`, MB-Q4), exactly as to DFU's own text; a patch whose anchor the pack's text no longer holds warns and the pack's text loads as written. Over this pack: `_BRISIEN` (START1 + AUDIT STARTS Q3: the cave's `say 1025` leaves the start-up, the journal's shipwreck paragraph goes, Lady Brisienna's first letter is said true of every start) - all three anchors found exactly once in the Definitive Edition's `_BRISIEN` (its `_begin_` task keeps `pc at PiratesHold set _exitstarter_` + `say 1025`; messages 1010 and 1020 keep the lines), so the table is unchanged. The other four tables (A0C00Y10, M0B11Y18, C0B00Y02, __DEMO05) name quests this pack does not carry.

## What the edition changes (vs `vendor/dfu-quests`)

The author's work, not the port's - read the files. In one line each: the classic decompile headers go (`-- Quest: C:\QUESTS\...`, `Messages: N`), every DisplayName gains ` [Definitive]`, `_BRISIEN` opens with a prompt (`1027 Do you wish to start the main quest? [1/3]`) instead of the cave's timers (the `_remindpc_` / `_pcfailed_` letters and the `stopMainQuest` failure are gone; `_exiting_` is a `when not _exitstarter_` task), and the chapters' text and task fixes the mod's own notes describe.

| file | sha256 (16) | bytes | vs DFU's text (lines -/+) |
|---|---|---|---|
| `Quests/S0000001.txt` | ae201d5a96a9f5fa | 14042 | -42/+26 |
| `Quests/S0000002.txt` | 9418967183aed6f1 | 13592 | -43/+33 |
| `Quests/S0000003.txt` | 2577064b132a2b9a | 6682 | -31/+15 |
| `Quests/S0000004.txt` | 23fb76597e92753f | 7762 | -65/+54 |
| `Quests/S0000005.txt` | c7f19b67d1ddca95 | 6211 | -36/+18 |
| `Quests/S0000006.txt` | 99aac401ec5c6353 | 7975 | -19/+16 |
| `Quests/S0000007.txt` | 2dcbdd23c01c8001 | 17845 | -53/+26 |
| `Quests/S0000008.txt` | c1dd5019435110ec | 17100 | -132/+114 |
| `Quests/S0000009.txt` | abfb56ad5a9128c4 | 7864 | -25/+21 |
| `Quests/S0000010.txt` | 7da15cf6ee5a625e | 6517 | -30/+17 |
| `Quests/S0000011.txt` | 1e81dbff401c99f4 | 11589 | -163/+36 |
| `Quests/S0000012.txt` | 821d1e47070b054c | 8239 | -50/+21 |
| `Quests/S0000013.txt` | 6e51723e18ee1eb0 | 7444 | -32/+17 |
| `Quests/S0000015.txt` | 816e5cc8196ea1a4 | 8246 | -39/+14 |
| `Quests/S0000016.txt` | 1e4043cbe76939cd | 3641 | -8/+7 |
| `Quests/S0000017.txt` | 48fba5b87c284644 | 4604 | -28/+18 |
| `Quests/S0000018.txt` | 112d4cc09efbbf5e | 4318 | -53/+37 |
| `Quests/S0000020.txt` | b9465573c10b5fe4 | 4892 | -35/+32 |
| `Quests/S0000021.txt` | 40e3129d5ebbc398 | 5480 | -23/+20 |
| `Quests/S0000022.txt` | c6500f3ace8725fd | 1534 | -40/+5 |
| `Quests/S0000977.txt` | a25dcd9cf8f9aa19 | 1474 | -6/+13 |
| `Quests/S0000988.txt` | 60115bbd35f614fe | 6127 | -20/+8 |
| `Quests/S0000999.txt` | 6cbc1b3a753c3310 | 9232 | -46/+42 |
| `Quests/_BRISIEN.txt` | 3f0b30418fa4e027 | 8454 | -79/+20 |

The runtime door is the quest pack door (`src/scenes/quest/questData.js`: a pack's same-named quest replaces DFU's when the pack is on; Rust `crates/tuo-stages/src/quest_host/pack.rs` overlay). Validated online by the quest harness (`tools/questOnlineValidate.mjs`, the main quest as one thread) - the numbers are in `review/PROGRAM-2026-11-23/MB-Q4-report.md`. Online the ruleset must carry the same texts (server.csv row proposed there).
