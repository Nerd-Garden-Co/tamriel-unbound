# unleveled-quests - Unleveled Quests (MB-Q4, DIRECTIVE 40)

**Unleveled Quests 2.11** for Daggerfall Unity, by **Jay_H** (Jehuty; shipped archive `Unleveled Quests-51-2-11-1744509444.zip`, Nexus mod 51; a loose-file replacer, no bundle and no GUID). The mod's own description (its readme): "Intended to be used with 'Unleveled Mobs,' though it works on its own ... Knightly Orders are now very difficult. The Dark Brotherhood and the Fighters Guild are much easier to start with, whereas temples and mages guilds are intermediate."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

What is here: the archive's loose `Quests/` (77 `UQ*` quests - unleveled variants of the classic guild quests under new names - and the mod's `_TUTOR__.txt`), `Tables/QuestList-Classic.txt` (the replacement list, which points the guilds at the UQ* names) with the author's `Tables/ORIGINAL-QuestList-Classic.txt` kept as the record, and `UnleveledQuestsReadme.txt` (at this folder's root), verbatim. What is NOT here: `Quests/0UNLEVELED QUESTS.txt` - a zero-byte marker file (the archive's "this folder is the mod's" sign); the loader would read it as a quest with no text, so it is left out and recorded here.

`_TUTOR__.txt` is the mod's six-line stub of DFU's tutorial ("Unleveled Quests Non-Tutorial") and replaces DFU's by name when the pack is on. The port never starts `_TUTOR__` (TUTOR2: its own `_TUTOR_TUO` stands in its place; `scenes/quest/questBridge.js` GAME_START_QUESTS), so the replacement is inert here - vendored as shipped, not dropped.

**Switch: OFF by default, exclusive with `rebalanced-vanilla-quests`** (`pack.json` `switch.excludes`): both packs replace `QuestList-Classic.txt`, so the loader's resolver (`src/systems/packSwitches.js`, MB-0) keeps the earlier name when both are on and warns - the earlier name is `rebalanced-vanilla-quests`, so a player who turns both on gets that one. The UQ* quests load and the list replaces the shipped Classic list only while the pack is on (`src/scenes/quest/questData.js`); the port's quest-text patches apply by name - none of the UQ* names has one (the patched `M0B11Y18` is DFU's; `UQM0B11Y18` is the mod's own text, unpatched, as DFU reads it). The author's ORIGINAL- list is an older DFU edition than `vendor/dfu-quests` (six rows differ: N0B11Y18 enabled, the three Witches minReqs 1/2/4 for 10/20/40, A0C00Y16 enabled, K0C00Y06's note) - the record of what the mod replaced, never read (its name is not `QuestList-*`).

| file | sha256 (16) | bytes | note |
|---|---|---|---|
| `Quests/UQ00B00Y00.txt` | e4fc64a7f2ca5034 | 3282 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B00Y00.txt` | 249a6e6f55234cb4 | 6085 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B00Y01.txt` | b9c97b1ef679ca7c | 2989 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B10Y04.txt` | 80d64050387d3b8a | 5724 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B20Y07.txt` | f40dafd482ba4b16 | 3484 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B40Y08.txt` | bcb2a2f486223fd6 | 2518 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B40Y09.txt` | 6742cd047a15cd14 | 2657 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B50Y11.txt` | ab541b5b403c3217 | 3081 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B60Y12.txt` | 3c1e4274fe8337a2 | 4342 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B70Y14.txt` | cece68af18c4f780 | 5503 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B70Y16.txt` | 99bead67a1b1ca8f | 3172 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B71Y03.txt` | a2820d39f7795c31 | 10435 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B80Y17.txt` | 2c7b2a9b4ee4d00d | 2979 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0B81Y02.txt` | 5aa14e1942537433 | 9988 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0C00Y05.txt` | a3ec65983a93d9c6 | 3851 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0C00Y06.txt` | dbb0f8f92f9b6dbf | 2988 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQB0C00Y10.txt` | 22f8e74980aa0686 | 2917 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B00Y00.txt` | 8303138bf40bd196 | 3394 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B00Y01.txt` | f8ea4d897360bd2f | 17343 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B00Y03.txt` | 3c200e99c8bc9842 | 3958 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B00Y04.txt` | e7759dd5be1c2b5d | 4366 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B00Y14.txt` | 42e8e33fb1f82823 | 5907 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B10Y05.txt` | f26712e610394254 | 4205 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B10Y06.txt` | cc8aeae18f74cadd | 2930 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B10Y07.txt` | 9943d7c39b44f746 | 3468 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B10Y15.txt` | 4bda40c82bf92465 | 5549 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B20Y08.txt` | 056a933286733a45 | 2929 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQC0B3XY09.txt` | e14aeac87188c38e | 5106 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQD0B00Y00.txt` | 562e41075ecd8894 | 4377 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQE0B00Y00.txt` | bea6cc744be2415c | 4867 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQF0B00Y00.txt` | df222169eafee49b | 5608 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQG0B00Y00.txt` | 6ffdb219e9d6aef2 | 3514 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQH0B00Y00.txt` | 15c335a5aea4966b | 4239 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQJ0B00Y00.txt` | 501ab7c4b53f7071 | 3971 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B00Y00.txt` | b62427055f339287 | 3755 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B00Y01.txt` | d02ef91849ce4740 | 4410 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B00Y03.txt` | 3dfd072adb95bf54 | 3466 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B10Y01.txt` | 0ed042623e086c7d | 4021 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B10Y03.txt` | 65253424fe539a05 | 5236 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B20Y02.txt` | 0bf9ea4442743dc2 | 4703 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B30Y03.txt` | 5c8a68fdfb102dd4 | 4902 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B30Y09.txt` | fec4b800b0419b68 | 3289 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B40Y04.txt` | f9c4d3007b1d0ffe | 4503 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B50Y11.txt` | 517cf212add4387f | 7566 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQL0B60Y10.txt` | 8ab95da2c0671043 | 3676 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B00Y00.txt` | a9855ddb87abf780 | 3995 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B00Y06.txt` | 0949f46f8a9ab7a1 | 4567 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B00Y07.txt` | 588f50d816fa07e5 | 3427 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B00Y15.txt` | c6f5931adc6c8e94 | 4040 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B00Y16.txt` | 3c374f27a511b6d7 | 6457 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B00Y17.txt` | 260d88cfffb35248 | 8446 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B11Y18.txt` | b2f0194458a5694e | 15650 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B1XY01.txt` | fab3eb957fc98db2 | 3979 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B20Y02.txt` | 7fc50edd3f295cc8 | 4183 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B21Y19.txt` | 176c76b64aaa8e45 | 8113 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B30Y03.txt` | 41d7cf655dd4dcd9 | 4028 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B30Y04.txt` | cc9b0066a933a278 | 4485 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B30Y08.txt` | dbf6dbf43c74502d | 3693 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B40Y05.txt` | d2ec5fbf0db6b891 | 6440 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B50Y09.txt` | e2fd2790c0b4d422 | 3522 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQM0B60Y10.txt` | 29018a1151fc7214 | 4460 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B00Y04.txt` | 6335bc6232a6a3f6 | 3319 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B00Y06.txt` | c634fcb5ccef0282 | 4305 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B00Y08.txt` | fa5c7dc3c506447b | 4433 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B00Y09.txt` | 5e722def7ce2359b | 10641 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B00Y16.txt` | f96a0893f5c3cef3 | 7014 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B00Y17.txt` | 079fb00f90c049fd | 13321 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B10Y01.txt` | 55c63af58dceaefc | 5385 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B10Y03.txt` | 0700cf7a19e98d0c | 5193 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B20Y02.txt` | 99a417d18c7249ac | 6475 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B20Y05.txt` | c1ebc6caf98b9622 | 4610 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B21Y14.txt` | 76dfc86866fc5058 | 9773 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B30Y15.txt` | 414bc0b7def96a6f | 3967 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0B40Y07.txt` | a0b85bd46bd810cb | 6559 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0C00Y11.txt` | a9d611a81514df1a | 4017 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0C00Y12.txt` | ea8c49be900f9292 | 3921 | new quest (UQ-prefixed; the list points at it) |
| `Quests/UQN0C00Y13.txt` | 1160a53517b9020b | 3344 | new quest (UQ-prefixed; the list points at it) |
| `Quests/_TUTOR__.txt` | ef916e9499e9a978 | 327 | replaces DFU's tutorial script by name (-422/+6 lines); the port never starts _TUTOR__ (TUTOR2), so it is inert |
| `Tables/ORIGINAL-QuestList-Classic.txt` | ceb2395af937ff87 | 10612 | the author's backup of the list it replaced - an OLDER DFU edition than vendor/dfu-quests' (6 rows differ); kept as the record, never read (not a QuestList- name) |
| `Tables/QuestList-Classic.txt` | b38a9966171f54ae | 10833 | replaces DFU's (-150/+150 lines vs the vendored DFU list) |

The runtime door is the quest pack door (`src/scenes/quest/questData.js`; Rust `crates/tuo-stages/src/quest_host/pack.rs` overlay). Online the room's ruleset decides which classic list a session reads (server.csv row proposed in `review/PROGRAM-2026-11-23/MB-Q4-report.md`).
