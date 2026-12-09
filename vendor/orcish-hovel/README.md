# OrcishHovel.Json (Nexus mod 1266) - HELD, switched off (vendored verbatim; its four records key to a block nothing here ships)

**OrcishHovel.Json** (Nexus Daggerfall Unity mod 1266, file `OrcishHovel.Json-1266-4`; no manifest, no readme, no
author line in the archive - the author's name is the Nexus page's, for the owner to fill in by hand, DIRECTIVE 16d).
Four loose world-data files, as the World Data Editor writes building records.

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16).

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own.**

| file | sha256 (first 16) |
|---|---|
| the archive, `OrcishHovel.Json-1266-4-1778382574.zip` | `b658290ec8698202` |
| `WorldData/RESIOS00.RMB-545-building9.json` | `c66c613ce3b60db0` |
| `WorldData/RESIOS00.RMB-723-building1.json` | `cd5559db5a3e6dbc` |
| `WorldData/RESIOS00.RMB-723-building2.json` | `78649b973367e24a` |
| `WorldData/RESIOS00.RMB-723-building3.json` | `46560a58327465b6` |

## What the mod is

Four complete orc-hovel interiors (`<block>-<index>-building<n>.json` building replacements, each with its exterior
model, its interior models, flats and people, and its automap):

| record | BuildingType | exterior models | interior models / flats / people |
|---|---|---|---|
| `RESIOS00.RMB-545-building9` | 14 (FactionId 84, Quality 18) | 501 | 90 / 23 / 9 |
| `RESIOS00.RMB-723-building1` | 18 (Quality 5) | 505 | 24 / 10 / 1 |
| `RESIOS00.RMB-723-building2` | 18 (Quality 5) | 503 | 49 / 12 / 2 |
| `RESIOS00.RMB-723-building3` | 18 (Quality 5) | 263, 54001 | 57 / 8 / 1 |

## Why it is held (NEXUS-PLAN 3.3 #2; owner, DIRECTIVE 16c: held until decided)

The keys dangle. DFU's rule for a building file is `<block>-<BLOCKS.BSA index of that block>-building<n>`, and:

- no `RESIOS00.RMB` exists anywhere: not in classic BLOCKS.BSA, not in Cities Overhauled - Orsinium 1.7 (which ships
  `RESIOS01.RMB`), not in any archive of the set;
- BLOCKS.BSA index 545 is `RESIAS00.RMB` and 723 is `DARKAA01.RMB` - so the four files cannot match one block under
  DFU's rule either, and in DFU as in the port they are never asked for.

Candidate target, if the owner ever re-keys them: `RESIOS01.RMB`'s 22 House2 subrecords (exterior models 157, 200,
202, 204, 208, 209, 215, 545, 133). Owner's decision 2026-11-26: NOT re-keyed - the four files stay as the author wrote
them, switched OFF, until the mod that ships `RESIOS00.RMB` arrives or the owner picks the RESIOS01 houses.

## What is here, and what the switch does

- `WorldData/*.json` - the four files, byte for byte (the loose-file arm of both doors: JS `scenes/modWorldData.js`
  globFiles -> `registerWorldDataAsset`; Rust `worlddata/door.rs load_door` -> `add_json`).
- The switch is the port's `Enabled` (`src/systems/modSettings.js`), **default off**. Off, the door serves none of the
  four names. On, the four records are registered under their names without error and wait for a block to ask for
  them - none does, so the game is unchanged either way (`test/formats/worldData/nx2_worlddata.test.js`;
  `crates/tuo-world/tests/nexus_worlddata_pins.rs`). Nothing is copied out of Daggerfall; switching off is the whole
  recovery.
