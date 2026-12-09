# basic-urban-encounters - Basic Urban Encounters 1.5 STANDARD (Harbinger451; its 28 quests and its list vendored, verbatim)

**Basic Urban Encounters 1.5 (STANDARD)** for Daggerfall Unity, by **Harbinger451** (shipped archive
`Basic Urban Encounters STANDARD-858-1-5-1742844554.zip`, Nexus mod 858; a loose quest pack - no bundle, no GUID). The mod's own
description: "Mob NPC encounters adding a little more life to the settlements of the Iliac Bay. Makes the urban environment a
little more adventurous, eventful and dangerous ... especially at night!"

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

It needs **Quest Actions Extension** (Jagget, 2.0.0); nothing of that mod is carried.

## What is here

Every file is the archive's, byte for byte; `QuestPacks/Harbinger451/BasicUrbanEncounters Quests/` is flattened to `Quests/`.

| File | sha256 (first 16) |
|---|---|
| the zip, `Basic Urban Encounters STANDARD-858-1-5-1742844554.zip` (55,914 bytes) | `e13616153997905a` |

- `Quests/BUENC000-003.txt` - the clock (BUENC000 is the InitAtGameStart row) and its arms.
- `Quests/URBAN*ENCOUNTER*.txt` - the 24 encounters (animals, assassins, bandits, daedra, knights, mages, magicals, mercenaries,
  monsters, orcs, pilgrims, rangers, sorcerers, thieves, troubadours, undead, vermin, werecreatures).
- `Quests/QuestList-BasicUrbanEncounters.txt` - the list: one row.
- `Basic Urban Encounters ReadMe.txt` - the archive's readme, verbatim.
- `pack.json` - the pack's declaration (RW20's door): **switch off by default** - the port's living world spawns its own
  (MODS-PLAN row 09); the player turns it on in the Mods pane. An existing character needs `startquest BUENC000` once, as the
  readme says of DFU.

## What the port found (MB-Q2, 2026-11-29)

All 28 quests parse. One line in each of 27 files matches no template and pends: `player current-state is resting` (QAE 2.0.0's
PlayerCurrentState condition, not ported - reported to the coordinator), which the author uses to hold an encounter while the
player rests; pending, the hold never fires. Never edited.
