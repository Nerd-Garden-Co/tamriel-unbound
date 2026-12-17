# dark-brotherhood-invitation - Receive a Dark Brotherhood Invitation (MB-0 extract, DIRECTIVE 40)

**Receive a Dark Brotherhood Invitation 1.0** for Daggerfall Unity 1.1.1, by **Jehuty** (shipped archive `Receive a Dark Brotherhood Invitation-917-1-0-1736755534.zip`, Nexus mod 917; GUID `ec44feef-8126-4c15-9fb7-55cb04285969`). The mod's own description: "Choose to receive an invitation to the Dark Brotherhood at game start.".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

What is here: the bundle's text assets, written once by `tools/dfmodQuestExtract.mjs` (archive sha256 `7eab60544ab7ff27`, bundle sha256 `886266d78743c0c1`): `Quests/becomedb.txt`, `Tables/QuestList-becomedb.txt`; `dark-brotherhood-invitation.dfmod.json` is the manifest verbatim.
What is NOT here: nothing was left out. The runtime door is the quest pack door (`src/scenes/quest/questData.js`, Rust `crates/tuo-stages/src/quest_host/pack.rs`); the port's quest-text patches are for DFU's own texts and leave these as written.

## Notes (MB-Q1, 2026-11-29)

Jehuty is Jay_H (the author's readme and Nexus profile Jayh2971; MODS-PLAN rows 14, 50, 51, 54, 64 name him so). The pack was extracted from the shipped zip on E:\Mods with `tools/dfmodQuestExtract.mjs` run from PowerShell (the archive sha above is the zip's). The pack's quests were parsed headless on the port's quest machine (`test/systems/quest/mbq1_packs.test.js`); the lines the port's action patterns do not read are pinned there as written and reported in the design notes (MB-Q1) - these files are never edited.

The one quest parses with nothing pending. It is an InitAtGameStart row: every new character is asked once whether they want the invitation, and a yes starts DFU's own `L0A01L00`. MODS-PLAN row 54 asked for an Alternate-Starts option row; the start-choice page is parked (the design notes), so the quest door carries it as the mod itself does.
