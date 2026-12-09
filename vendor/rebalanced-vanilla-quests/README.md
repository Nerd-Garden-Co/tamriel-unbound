# rebalanced-vanilla-quests - Rebalanced Vanilla Quests (MB-Q4, DIRECTIVE 40)

**Rebalanced Vanilla Quests 1.3** for Daggerfall Unity 1.1.1, by **Harbinger451** (shipped archive `Rebalanced Vanilla Quests-1234-1-3-1780499490.zip`, Nexus mod 1234; a loose-file replacer - "There is no DFMOD to enable", no GUID). The mod's own description (its ReadMe): "Reorders Side Quests for a more Sensible Progression as you Rank/Level up. Fixes Minor Bugs/Errors. Mitigates Notorious Rep Penalty Excesses. Reinstates "Lost" Quests. Fleshes Out Underdeveloped Ones."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

What is here: the archive's loose `Quests/` (54 edited vanilla quests, CRLF as shipped), `Tables/QuestList-Classic.txt` (the replacement list; its per-row notes are the author's change log) and `Docs/RebalancedVanillaQuests ReadMe.txt` (at this folder's root), verbatim. What is NOT here: nothing was left out (the author's "backup of the original files" is a separate optional download, not in this archive). The ReadMe says "RVQ Does Not Touch Any of the Main Quests" - no S0000* file; its one S-file, `S0000501` (Lord K'avar Part III), is a Fighters Guild quest by name.

**Switch: OFF by default, exclusive with `unleveled-quests`** (`pack.json` `switch.excludes`): both packs replace `QuestList-Classic.txt`, so the loader's resolver (`src/systems/packSwitches.js`, MB-0) keeps the earlier name when both are on and warns. A same-named quest replaces DFU's and the list replaces the shipped Classic list only while the pack is on (`src/scenes/quest/questData.js`); the port's quest-text patches apply by name as they do to DFU's own text - none of this pack's names has one (A0C00Y10, M0B11Y18, C0B00Y02 are not here).

| file | sha256 (16) | bytes | vs DFU's text (lines -/+) |
|---|---|---|---|
| `Quests/A0C00Y06.txt` | 5615527b124b66f4 | 3705 | -29/+16 |
| `Quests/A0C00Y08.txt` | 150199646c1bb40c | 5557 | -25/+4 |
| `Quests/A0C00Y17.txt` | 333473bdd321a642 | 7642 | -32/+12 |
| `Quests/A0C01Y03.txt` | 8930514cde9b0a20 | 6195 | -36/+11 |
| `Quests/A0C01Y06.txt` | 5a52c953c7a45dcb | 5837 | -66/+33 |
| `Quests/A0C10Y02.txt` | e4ab73bdd2bf8012 | 4840 | -25/+6 |
| `Quests/B0B20Y07.txt` | e3fde5f37189c0ee | 3886 | -18/+9 |
| `Quests/B0B40Y08.txt` | 1183b2e7371e36bb | 3019 | -19/+13 |
| `Quests/B0B50Y11.txt` | 6560f33dd63f15b5 | 3200 | -23/+11 |
| `Quests/B0C00Y10.txt` | 3934289a2af92842 | 3222 | -20/+13 |
| `Quests/K0C00Y06.txt` | 530626d59fbf3cc7 | 40511 | -22/+17 |
| `Quests/K0C01Y00.txt` | a923d3975ed3893f | 7643 | -41/+13 |
| `Quests/L0A01L00.txt` | 977290c47dea1e9c | 7114 | -38/+44 |
| `Quests/M0B00Y06.txt` | ea40e2622f17c4de | 4325 | -23/+9 |
| `Quests/M0B00Y07.txt` | 31f6c78ea60a1023 | 3407 | -26/+9 |
| `Quests/M0B00Y15.txt` | a8121b46d35fa3cf | 4156 | -22/+11 |
| `Quests/M0B00Y16.txt` | 63d0102dc5313e3b | 6839 | -41/+28 |
| `Quests/M0B00Y17.txt` | 9ff91faa2b32102f | 8875 | -50/+30 |
| `Quests/M0B1XY01.txt` | b8d4865af2c93c36 | 4309 | -28/+26 |
| `Quests/M0B20Y02.txt` | e6cd6917c17f0a43 | 4420 | -41/+36 |
| `Quests/M0B21Y19.txt` | 892afa14b65956cb | 9299 | -13/+11 |
| `Quests/M0B30Y03.txt` | 344cf6a8bf3e7f98 | 4622 | -18/+23 |
| `Quests/M0B30Y04.txt` | 698fdb1c449ed0b5 | 4893 | -24/+24 |
| `Quests/M0B30Y08.txt` | 6ed0147bf27c30cc | 3561 | -36/+14 |
| `Quests/M0B40Y05.txt` | e9ebe366cd2d875a | 6766 | -36/+27 |
| `Quests/M0B50Y09.txt` | a90dbe51edf66e76 | 3350 | -34/+14 |
| `Quests/M0B60Y10.txt` | d293409b838210ed | 4066 | -40/+15 |
| `Quests/M0C00Y11.txt` | db8386caece9838c | 2792 | -35/+12 |
| `Quests/M0C00Y12.txt` | d99f38a8d614b9a0 | 2848 | -32/+12 |
| `Quests/M0C00Y13.txt` | a8f4b10e4dada15c | 2720 | -41/+26 |
| `Quests/M0C00Y14.txt` | 9149cdc0dda89d92 | 3496 | -18/+6 |
| `Quests/N0C00Y10.txt` | 2a2fc9f52e2138e3 | 6378 | -33/+6 |
| `Quests/O0A0AL00.txt` | 1955c75639843d23 | 6607 | -35/+63 |
| `Quests/O0B00Y00.txt` | 22e57baff8a7eae8 | 5285 | -49/+22 |
| `Quests/O0B00Y01.txt` | 23aeb2f2a39c2ac3 | 6176 | -60/+46 |
| `Quests/O0B00Y11.txt` | 6648346f3218e96b | 7998 | -79/+93 |
| `Quests/O0B00Y12.txt` | 8f260ccfcee50862 | 4538 | -40/+46 |
| `Quests/O0B10Y00.txt` | 8fa83b2ef99a226b | 5526 | -53/+31 |
| `Quests/O0B10Y03.txt` | 6b6cd5f85ea8a627 | 4284 | -31/+11 |
| `Quests/O0B10Y05.txt` | 89c01c7acab2c279 | 4099 | -24/+16 |
| `Quests/O0B10Y06.txt` | e748589140f3c0e5 | 3247 | -24/+13 |
| `Quests/O0B10Y07.txt` | 24f69d12f4d0bc72 | 3688 | -33/+14 |
| `Quests/O0B20Y02.txt` | 102cb3db035f73b3 | 3733 | -43/+58 |
| `Quests/O0B2XY04.txt` | caf5264898de0645 | 3718 | -42/+56 |
| `Quests/O0B2XY08.txt` | 6a722845dbaacadc | 3768 | -49/+57 |
| `Quests/O0B2XY09.txt` | 757d2d5db515f652 | 4103 | -46/+59 |
| `Quests/O0B2XY10.txt` | b618778398931cbe | 3752 | -39/+51 |
| `Quests/R0C10Y10.txt` | 96b4da4b409f0fa6 | 4056 | -27/+29 |
| `Quests/R0C10Y11.txt` | adec583f88db3e2d | 4503 | -30/+30 |
| `Quests/R0C10Y12.txt` | 934c6efad7c04fa7 | 4789 | -31/+29 |
| `Quests/R0C10Y13.txt` | b9a8a24eda72069c | 4471 | -27/+30 |
| `Quests/R0C11Y27.txt` | 17354d6422102fab | 14830 | -133/+424 |
| `Quests/R0C30Y25.txt` | 0506052ec08164f8 | 7989 | -2/+2 |
| `Quests/S0000501.txt` | 21636cb7d9799e55 | 7382 | -3/+4 |
| `Tables/QuestList-Classic.txt` | df293ed832398574 | 19471 | -198/+194 |

The runtime door is the quest pack door (`src/scenes/quest/questData.js`; Rust `crates/tuo-stages/src/quest_host/pack.rs` overlay). Online the room's ruleset decides which classic list a session reads (server.csv row proposed in `review/PROGRAM-2026-11-23/MB-Q4-report.md`).
