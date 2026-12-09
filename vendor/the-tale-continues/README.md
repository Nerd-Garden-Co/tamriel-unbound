# the-tale-continues - The Tale Continues (MB-0 extract, DIRECTIVE 40)

**The Tale Continues 1.2** for Daggerfall Unity 1.1.1, by **Jehuty** (shipped archive `The Tale Continues-913-1-21-1736266621.zip`, Nexus mod 913; GUID `fdc86515-998d-48f4-b770-fc7693df34e1`). The mod's own description: "Adds additional narratives to key characters in Daggerfall's world. Currently includes Lhotun and Morgiah.".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

What is here: the bundle's text assets, written once by `tools/dfmodQuestExtract.mjs` (archive sha256 `9bfcfd91bd6f8b91`, bundle sha256 `439a10e39d8429c2`): `Quests/TTClhotun1.txt`, `Quests/TTClhotun2.txt`, `Quests/TTClhotun3.txt`, `Quests/TTCmorgiah1.txt`, `Quests/TTCmorgiah2.txt`, `Quests/TTCmynisera.txt`, `Tables/QuestList-TTC.txt`; `the-tale-continues.dfmod.json` is the manifest verbatim.
What is NOT here: nothing was left out. The runtime door is the quest pack door (`src/scenes/quest/questData.js`, Rust `crates/tuo-stages/src/quest_host/pack.rs`); the port's quest-text patches are for DFU's own texts and leave these as written.

## Notes (MB-Q1, 2026-11-29)

Jehuty is Jay_H (the author's readme and Nexus profile Jayh2971; MODS-PLAN rows 14, 50, 51, 54, 64 name him so). The pack was extracted from the shipped zip on E:\Mods with `tools/dfmodQuestExtract.mjs` run from PowerShell (the archive sha above is the zip's). The pack's quests were parsed headless on the port's quest machine (`test/systems/quest/mbq1_packs.test.js`); the lines the port's action patterns do not read are pinned there as written and reported in the design notes (MB-Q1) - these files are never edited.

All six quests parse; 19 lines in four of them are Quest Actions Extension actions the port does not restate yet (`update-quest-item ... set-material` / `add-enchantment`, `player inblock position`, `player current-region-index is N`) and stay pending. The shipped zip also carries a loose `Quests/` folder with edited copies of the main quest's `S0000001`, `S0000004` and `S0000020` (68, 119 and 67 changed lines against the vendored DFU texts); they are NOT here - they merge with the Main Quest Definitive Edition's copies in MB-Q4 (MODS-PLAN section 8).
