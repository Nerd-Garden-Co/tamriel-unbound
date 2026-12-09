# sigil-cults - SIGIL 1.9 (author not named in the archive; its 150 quests and its list vendored, verbatim)

**SIGIL 1.9** for Daggerfall Unity, by an author not named in the archive (Nexus 224, Nexus mod page 224; shipped archive
`SIGIL (1.9)-224-1-9-1707226595.zip`; a loose quest pack - no bundle, no GUID, no readme). What it does, by its quests: "New Cults"
encounter lines near cities, hamlets, farms, graves and dungeon exteriors - cults of the Deep, the Fist, Gehenna, the
Lawbringers, the Stargazers and the Sun, prophets, gem and potion sellers, envoys, ambushes, all started from one
InitAtGameStart hub (AZCULTSTART).

The pack is named `sigil-cults` because the tree's own `sigil` is its online weapon law (a name clash only).

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file is the archive's, byte for byte; `QuestPacks/SIGIL/` is flattened to `Quests/`.

| File | sha256 (first 16) |
|---|---|
| the zip, `SIGIL (1.9)-224-1-9-1707226595.zip` (155,980 bytes) | `f9ccbf871c7ac788` |

- `Quests/AZCULT*.txt` - the 150 quests.
- `Quests/QuestList-SIGIL.txt` - the list: one row, AZCULTSTART under InitAtGameStart.
- `pack.json` - the pack's declaration (RW20's door): switch on by default, `switch.requires: ["dex"]`.

## What the port found (MB-Q2, 2026-11-29)

104 of the 150 quests parse with no line left unclaimed. The other 46 name Daggerfall Enemy Expansion foes - Wolf, Goblin, Druid,
Knight_Rider, Rogue_Rider, Lizard_Man, Necromancer_Glaivier, Bounty_Hunter, Dark_Slayer, Dog, Necromancer_Acolyte, Stone_Golem,
Boar, Iron_Golem, Mountain_Lion, Ogre, Skeletal_Soldier, Thief_Rider, Faded_Ghost, Ghoul, Ice_Golem, Lizard_Warrior, Minotaur,
Mudcrab, Necromancer_Assassin, Bat, Blood_Spider, Dremora_Churl, Fire_Daemon, Grotesque, Homunculus, Land_Dreugh, Medusa,
Rogue_Druid, Royal_Knight, Troll, Witch_Defender - and fail to parse while that bestiary is parked (PARK-1, held id `dex`): the
Foes table has no row for the name and the Foe resource throws, as DFU does without the DEE mod. So the switch requires `dex`:
the pack stays off until a pack of that name stands, and comes on by its default then. Never edited.
