# thieves-guild-pimps-and-pushers - Thieves Guild Pimps And Pushers 2.0 - Harbinger451 (the quest pack, vendored verbatim; adult)

**Thieves Guild Pimps And Pushers 2.0** for Daggerfall Unity 1.1.1, by **Harbinger451** (shipped archive
`Thieves Guild Pimps And Pushers-716-2-0-1774467278.zip`, Nexus mod 716; the bundle
`Mods/thieves guild pimps and pushers.dfmod` carries GUID `8a700b72-1ea0-4153-802a-7a9c9eb028e6`). The mod's own
description: "Expands on the Thieves Guild's involvement in Prostitution and the Drugs Trade. Adds NEW Quests and
Drugs, which are now more prevalent, but using, selling or carrying illegal drugs might get you arrested."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## Adult

The author's list rows are flag `0`, not `X` - DFU offers these quests with or without Player Nudity. The owner's
plan files the pack with the two other adult packs (MODS-PLAN row 67: "adult switch for the quests"), so the pack
carries `adult: true` in `pack.json` (MB-0.3) and the WHOLE pack is the gate: switched off by default, read only while
the Player Nudity setting (ChildGuard) is on, and online only in a room whose ruleset allows adult packs
(`src/systems/packSwitches.js` `adultPackOff`, the tool's `pack_manifest.py`, the Rust `pack_switches.rs`). With the
pack on, the rows enter their pools as DFU files them (no per-row X gate - the list is as written).

## What is here - the quests only

| File | sha256 (first 16) |
|---|---|
| the zip, `Thieves Guild Pimps And Pushers-716-2-0-1774467278` | `83722796a8e12d7c` |
| `Quests/*.txt` (the 18 files concatenated in name order) | `115a6460e804d14b` |
| `Mods/thieves guild pimps and pushers.dfmod` (NOT vendored here - for MB-I1's record) | `4d1fdf940c7623bc` |

- `Quests/TGPAP000.txt` - `Quests/TGPAP014.txt`, `TGPAP017.txt`, `TGPAP018.txt` - the 17 quests, byte for byte
  (TGPAP015/016 are the author's "still to come" and are not in the archive); the archive's
  `QuestPacks/Harbinger451/ThievesGuildPimpsAndPushers Quests/` folder flattened to `Quests/`.
- `Quests/QuestList-ThievesGuildPimpsAndPushers.txt` - the author's list, verbatim: 17 rows, flag `0`, under
  GeneralPopulace (the Thieves Guild) and Commoners.
- `ThievesGuildPimpsAndPushers-ReadMe.txt` - the author's readme, verbatim.

What is NOT here: the bundle `Mods/thieves guild pimps and pushers.dfmod` and everything in it - `ItemTemplates.json`
(the eight drugs 1560-1567: Indulcet, Sursum, Quaesto Vil, Aegrotat, Skooma, Moon Sugar, Tobacco, Incense of Mara),
the item pictures `1560_0-0` - `1567_0-0`, `DrugSpellIcons` (128x16) + `SpellIcons/DrugSpellIcons.json`,
`Shaders/ScreenFx.shader` + `screenfx_perlin_noise`, and the three scripts (`ThievesGuildPimpsAndPushersMain.cs`,
`ScreenEffect.cs`, `ScreenFxEffect.cs`: the drug effects, addiction, the smuggling law). Those are lane MB-I1's
(MODS-PLAN section 2 `### MB-I`). The bundle's manifest names an optional dependency on `tail of argonia`
(the drugged screen effects' Y-sheering); nothing here needs it. The DLL is read, never run. The optional HD patch
is left in the archive.

## What it needs

The drug items: the sell-to-the-guild quests (TGPAP010-014, 018) test `player possesses 5 items class 0 subclass
560-565` and the buy quests hand over the same, so until MB-I1 lands the templates the classic four (560-563) exist
and Skooma / Moon Sugar (564/565) do not - those quests cannot complete, by design, with the items absent. The
`legal repute -N` lines are classic quest actions. The runtime door is the quest pack door
(`src/scenes/quest/questData.js` over `src/systems/vendorPacks.js` `packQuestEntries`).
