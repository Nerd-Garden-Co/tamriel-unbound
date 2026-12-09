# basic-wilderness-encounters - Basic Wilderness Encounters 1.6 DEX (Harbinger451; its 32 quests and its list vendored, verbatim)

**Basic Wilderness Encounters 1.6 (DEX build)** for Daggerfall Unity, by **Harbinger451** (shipped archive
`Basic Wilderness Encounters DEX-585-1-6-1758812139.zip`, Nexus mod 585; a loose quest pack - no bundle, no GUID). The mod's own
description: "Fairly simple mob NPC encounters for those who like to venture into the wilds by horse, wagon or on foot. Makes the
journey a bit more adventurous, eventful and dangerous, but hopefully without being overwhelming!" This is the author's DEX
build: "the same as the standard release but with added DEX enemies and a couple of new DEX specific encounters".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file is the archive's, byte for byte; `QuestPacks/Harbinger451/BasicWildernessEncounters Quests/` is flattened to `Quests/`.

| File | sha256 (first 16) |
|---|---|
| the zip, `Basic Wilderness Encounters DEX-585-1-6-1758812139.zip` (52,942 bytes) | `2d778153eb717808` |

- `Quests/BWENC000-003.txt` - the clock (BWENC000 is the InitAtGameStart row) and its arms.
- `Quests/*ENCOUNTER*.txt` - the 28 encounters.
- `Quests/QuestList-BasicWildernessEncounters.txt` - the list: one row.
- `Basic Wilderness Encounters ReadMe.txt` - the archive's readme, verbatim.
- `pack.json` - the pack's declaration (RW20's door): **switch off by default** (the port's living world spawns its own, MODS-PLAN
  row 10) and `switch.requires: ["dex"]` - the Daggerfall Enemy Expansion bestiary is parked (PARK-1, held id `dex`), so the
  pack stays off until a pack of that name stands. An existing character needs `startquest BWENC000` once, as the readme says of DFU.

## What the port found (MB-Q2, 2026-11-29)

17 of the 32 quests parse; the other 15 (ANIMENCOUNTER, BANDENCOUNTER0, DAEDENCOUNTER, DRUIENCOUNTER0, KNIGENCOUNTER,
KNIGENCOUNTER0, LIZAENCOUNTER, MAGIENCOUNTER, MONSENCOUNTER, NECRENCOUNTER0, ORCSENCOUNTER, THIEENCOUNTER0, UNDEENCOUNTER,
VERMENCOUNTER, WITCENCOUNTER0) name DEE foes - Wolf, Boar, Dog, Dremora_Churl, Hell_Hound, Land_Dreugh, Mudcrab, Bat, Druid,
Rogue_Druid, Faded_Ghost, Ghoul, Goblin, Homunculus, Ice_Golem, Iron_Golem, Stone_Golem, Knight_Rider, Rogue_Rider, Thief_Rider,
Lizard_Man, Lizard_Warrior, Minotaur, Mountain_Lion, Necromancer_Acolyte, Necromancer_Assassin, Ogre, Skeletal_Soldier,
Snow_Wolf, Troll, Witch_Defender - and fail to parse until the bestiary returns, as in DFU without DEE. Two of the names are
the author's own misspellings of DEE's (NECRENCOUNTER0's `Necromancer_Glavier` and `Skeletal_soldier`, lines 27 and 29), which DEE
itself would refuse - kept as written. Never edited.
