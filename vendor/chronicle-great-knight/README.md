# chronicle-great-knight - Chronicle of the Great Knight (MB-0 extract, DIRECTIVE 40)

**Chronicle of the Great Knight 1.03** for Daggerfall Unity 1.1.1, by **Jehuty** (shipped archive `Chronicle of the Great Knight-493-1-03-1736967515.zip`, Nexus mod 493; GUID `814be630-b8a7-4b1a-9c27-814b94d46d1c`). The mod's own description: "A short campaign involving The Great Knight, an NPC in Daggerfall lore Offered automatically for new characters, and can be activated on existing characters using the console.".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

What is here: the bundle's text assets, written once by `tools/dfmodQuestExtract.mjs` (archive sha256 `533a3fa6099774bb`, bundle sha256 `108edb61fea50137`): `Quests/JH_CGK1.txt`, `Quests/JH_CGK10a.txt`, `Quests/JH_CGK10b.txt`, `Quests/JH_CGK11.txt`, `Quests/JH_CGK2.txt`, `Quests/JH_CGK3a.txt`, `Quests/JH_CGK3b.txt`, `Quests/JH_CGK4.txt`, `Quests/JH_CGK4a.txt`, `Quests/JH_CGK5.txt`, `Quests/JH_CGK6a.txt`, `Quests/JH_CGK6b.txt`, `Quests/JH_CGK7.txt`, `Quests/JH_CGK8.txt`, `Quests/JH_CGK9.txt`, `Tables/QuestList-GreatKnight.txt`, `readme-GreatKnight.txt`; `chronicle-great-knight.dfmod.json` is the manifest verbatim.
What is NOT here: nothing was left out. The runtime door is the quest pack door (`src/scenes/quest/questData.js`, Rust `crates/tuo-stages/src/quest_host/pack.rs`); the port's quest-text patches are for DFU's own texts and leave these as written.

## Notes (MB-Q1, 2026-11-29)

Jehuty is Jay_H (the author's readme and Nexus profile Jayh2971; MODS-PLAN rows 14, 50, 51, 54, 64 name him so). The pack was extracted from the shipped zip on E:\Mods with `tools/dfmodQuestExtract.mjs` run from PowerShell (the archive sha above is the zip's). The pack's quests were parsed headless on the port's quest machine (`test/systems/quest/mbq1_packs.test.js`); the lines the port's action patterns do not read are pinned there as written and reported in the design notes (MB-Q1) - these files are never edited.

13 of the 15 quests parse. `JH_CGK3a` and `JH_CGK3b` name the foes `Dire_Ghoul` and `Blood_Spider` (Daggerfall Enemy Expansion's), which the port's `Quests-Foes` table does not carry, so the chapter after `JH_CGK2` cannot start; the pack ships switched OFF (`pack.json` `switch.default`) until the table does. Four `player within N units of foe` lines (Quest Actions Extension) stay pending. The bundle's sixteenth LooseQuestsList entry is the readme, carried as `readme-GreatKnight.txt`.
