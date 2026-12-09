# prostitutes-and-lovers - Prostitutes And Lovers 1.9 - Harbinger451 (the quest pack, vendored verbatim; adult)

**Prostitutes And Lovers 1.9** for Daggerfall Unity, by **Harbinger451** (shipped archive
`Prostitutes And Lovers-102-1-9-1746037799.zip`, Nexus mod 102; a loose quest pack since 1.4 - no bundle and no GUID).
The mod's own description (its readme): "Amorous Assignations with Prostitutes, Commoners, Nobles & Courtesans! Sacred
Prostitution at the House of Dibella! Added the Possibility for Longer Term Love Affairs and Relationships, plus other
Improvements and Additions!"

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## Adult

The author flags every row of the list `X` ("adult/nudity") and says "To play this mod you must make sure Player
Nudity is ticked on!". The pack carries that as `adult: true` in `pack.json` (MB-0.3): it is switched off by default,
reads only while the Player Nudity setting (ChildGuard) is on, and online only in a room whose ruleset allows adult
packs (`src/systems/packSwitches.js` `adultPackOff`; the tool's `pack_manifest.py` and the Rust `tuo-dfmod`
`pack_switches.rs` answer the same). The quest lists' own X gate (`questLists.js` / `lists.rs`, DFU's
`QuestListsManager`) stands under it: with the pack on, a row still needs the nudity setting to enter a pool.

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `Prostitutes And Lovers-102-1-9-1746037799` | `98db277796c60517` |
| `Quests/*.txt` (the 25 files concatenated in name order) | `1c37ad27945c40c3` |

- `Quests/PROST000.txt` - `Quests/PROST023.txt` - the 24 quests, byte for byte. The archive's
  `QuestPacks/Harbinger451/ProstitutesAndLovers Quests/` folder is flattened to `Quests/`, as the foraging pack's was.
  PROST021 is the start-up quest (`InitAtGameStart`) that runs the two random city events; PROST022/023 are its
  children, started by it and not listed.
- `Quests/QuestList-ProstitutesAndLovers.txt` - the author's list, verbatim: 22 rows, every one flag `X`; Commoners,
  Nobility, HolyOrder (Dibella) and one `InitAtGameStart`. The row `PROST020, Commoner, ...` names a group that is not
  a FACTION.TXT group ("Commoner", not "Commoners"), so DFU's list manager and the port's both drop it silently and the
  quest never enters a pool (it is still parsed and startable by name). Kept as written; the port never edits a
  vendored text.
- `ProstitutesAndLovers-ReadMe.txt` - the author's readme, verbatim.

What is NOT here: nothing was left out of the archive.

## What it needs

Quest Actions Extension (Jagget) for `reduce player health by N` (PROST005), restated in the port by MB-0.5
(`src/systems/quest/qaeVitals.js`, `crates/tuo-quest/src/actions/qae.rs`). Two QAE lines the port does not restate
yet are read as pending action lines, as DFU reads a line no action answers: PROST005:310 `infect player as vampire`
(QAE InfectPlayerWith) and PROST021:46 `player current-state is resting` (QAE CurrentStateIs) - reported by MB-Q3.

The runtime door is the quest pack door (`src/scenes/quest/questData.js` over `src/systems/vendorPacks.js`
`packQuestEntries`: the list registers behind the pack's switch, the quests load beside DFU's).
