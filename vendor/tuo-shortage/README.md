# tuo-shortage - A Short Larder (lane GUILD-SEA-B2, 2026-11-29)

Author: Tamriel Unbound (Nerd-Garden-Co) - the project's own writing, under the project's MIT LICENSE. No third-party
content: existing DFU places and items only.

THE SHORTAGE TEMPLATE (GUILD-SEA-PLAN 2b.2): a place whose stores run low advertises - the rumour in the region's talk
(systems/sea/seaRumours.js), the standing-supply contract at the harbour office, and THIS LINE in a tavern's mouth
(`offers: giver tavern`, QV6's door). One step, SHORT01 "A Short Larder": someone with work in a tavern names the
place and the good; the step closes on the ACT `cargo-delivered` the buyer door says when the sale lands
(systems/sea/npcBuyers.js `noteAct('cargo-delivered', 1)`), the purse the sheet's standard pay. The quest is the
advertisement; the sale is the act.

PLACEHOLDER PROSE: one plain message per panel (OWNER-HANDOFF-CONTENT 8.1 - the owner writes 6-10 variants, a
steward's plea, a reeve's, an abbot's, so the advertisement does not repeat). The macros the messages may name are the
line's `shortageLineOf(contract)` numbers (place, good, units, gold); until a host hands them in the text stays general.

The loader globs the folder like any pack's; the harness runs it: `node tools/questOnlineValidate.mjs --storyline
vendor/tuo-shortage/Questlines/shortage`.
