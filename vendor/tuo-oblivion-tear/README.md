# tuo-oblivion-tear - The Oblivion Tear (lane DAGON-Q, 2026-11-29)

Author: Tamriel Unbound (Nerd-Garden-Co) - the project's own writing, under the project's MIT LICENSE. No third-party
content: existing DFU foes, places and items only.

The storyline that leads to and opens Dagon's Breach (the owner, 2026-11-29: "His calamity event hasn't happened yet
due to the dagons breach not happening yet, it will happen as a quest line"). One line in the drop-in format
(the design notes), `Questlines/oblivion-tear/`: `line.json` and eight step scripts QLOT01-08.
The loader globs it like any pack's; the storyline harness runs it (`node tools/questOnlineValidate.mjs --storyline
vendor/tuo-oblivion-tear/Questlines/oblivion-tear`); its hold is pinned by test/held/oblivion_tear_held.test.js and
the Rust twin in crates/tuo-stages/src/quest_host/questlines.rs.

## The hold

The last step, QLOT08 "The Door Reopens", carries `needs: ["breach"]` - a need that holds only while the
`dagons-breach` feature is not held (systems/heldFeatures.js, through qlLines.js `breachNeedHolds`). While the hold
stands the runner never starts it: the line is taken, played to QLOT07 "The Sealing" (where its title pays) and
waits there, the window saying "Opens when the burning doors open." Lifting the hold (one id off HELD_FEATURES and
held.rs) starts the step of itself; no file here changes. The harness's `--lift` flag is the test-only lift
(heldFeatures.js liftHeldFeaturesForTest) that walks the whole line.

## The arc, in 3E 405

1. A Candle at the Temple - Idrenn Saule, a Wardkeeper of the Liminal Seal, hires a stranger the Order does not own.
2. What the Tavern Knows - a tapster who sells ash-sigils names the Scions' circle; coin or the blade.
3. The Ember Hall - the delve: the Scions' Razor-Bearer dies and his sigil is carried to the Wardkeepers, or sold
   to a Mages Guild conjurer who has begun asking after Dagon's marks.
4. The Keeper of the Seal - the old Keeper confesses the ward-candles went out; his candle is set at the Seal, where
   the Scions have already been.
5. The Herald of Ruin - the confrontation: the Scions' Herald and what his rite called through; the shard he carries.
6. The Covenant of Red Ash - the Order's own story read against the shard; the player's word on the old Keeper.
7. The Sealing - the Wardkeepers' rite at the Seal: sealed, not closed. The last reachable step while the hold stands.
8. The Door Reopens - the Scions' remnant pays Dagon's price and the sealed door tears: the Oblivion Tear, the first of
   the burning doors. The Gates arc's omens begin; a Master Conjurer of Wayrest starts asking (the Burning Doors).

## Lore boundaries kept (the design bundle's lore the design notes, read as a proposal, not canon)

- Set in 3E 405 in the Iliac Bay; nothing of later games, no Mythic Dawn, no Oblivion Crisis made inevitable.
- The Scions of the Razor are the local Dagon cult; Ysolde Marnhel's "faithful" (the Burning Doors) are what the
  Guild will call them. The Wardkeepers of the Liminal Seal are a containment order of priests, mages and scholars
  with no universal jurisdiction - their authority is a temple's hospitality and an old oath.
- The Covenant of Red Ash is told by its own Order as its founding story and doubted in the same breath; no Prince is
  shown keeping it. The Oblivion Tear is one local door reopened from within (the design notes' Rev 1.2 hook), never the
  Dragonfires, never a canonical city, never a continent.
- Rumour and fact are kept apart in the text ("they say", "the Scions call it").

## Assets (existing only)

Foes: Mage, Sorcerer, Battle_mage, Fire_daedra, Daedroth, Fire_atronach (DFU's own, Quests-Foes). Places: `remote
temple`, `remote tavern`, `remote dungeon`. Items: letter, gold, talisman, trinket, a holy candle (item class 10
subclass 10). No new art, sound or voice: `Voice/lines.json` carries every message's text in the voice contract's row
shape for the voicing lane to render later.
