# Forts Overhauled - Llugwych 1.3 - Cities Overhauled Team (ported 1:1; the author's edits vendored as one world-data pack, every block rebuilt from the player's own data)

**Forts Overhauled - Llugwych 1.3** for Daggerfall Unity 1.1.1, by
**Cities Overhauled Team** (Nexus Daggerfall Unity mod 570; GUID `423419ae-5871-4408-b6fa-92df488d21d5`;
ContactInfo "dotWayton on Nexus"). The mod's own description: "Overhauls Castle Llugwych into a small rural fort.".

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16: "Ensure all
location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own; the author's contact line above is the
manifest's, verbatim.**

| file | sha256 (first 16) |
|---|---|
| the archive, `Castles - Forts Overhauled - Llugwych-570-1-3-1775906772.zip` | `dbe971cd17cc668f` |
| `Mods/forts overhauled - llugwych.dfmod` (a Unity AssetBundle, the archive's one bundle) | `8bf79ea12061d738` |

## What the mod is

No code (the manifest lists no script). World data, as the World Data Editor writes it: `CUSTAA07.RMB`.

NO classic location lays `CUSTAA07.RMB`: MAPS.BSA gives Castle Llugwych (Ykalon, region 40, index 321) Direnni Tower's `CUSTAA06.RMB` (a classic bug the mod's page records - it expects "Fixed Dungeon Exteriors", Nexus 225, loaded before it). The block is served here; the location patch `WorldDataPatches/location-40-321.json` that lays it at Castle Llugwych is NX2's (NEXUS-PLAN 3.3 #1), under this same switch - until it lands the mod is a no-op in the port, as it is in DFU without the fix.

## What is here

- `forts-overhauled-llugwych.dfmod.json` - the manifest, verbatim, as the bundle carries it.
- `WorldDataPack/forts-overhauled-llugwych.pack.json.gz` - every world-data file of the mod as the author's EDIT of Daggerfall's own
  data (`src/formats/worldData/worldDataPack.js`, WD3): a block of one of Daggerfall's own names as the edit of that
  block, a new block as the edit of the classic block nearest it, a location as the edit of the location MAPS.BSA
  holds, a file with no classic self (a building record) carried whole; every subrecord or building half the author
  copied out of Daggerfall named by reference into the player's own BLOCKS.BSA, never written out. 1 file in 8 nodes, 3.7 KB gzipped (15.1 KB of text), an edit of its classic self.
  Built from the bundle by the clone's own builder (NX1, 2026-11-26):

  ```
  node tools/worldDataPackBuild.mjs <ARENA2> "Mods/forts overhauled - llugwych.dfmod" forts-overhauled-llugwych \
    vendor/forts-overhauled-llugwych/WorldDataPack/forts-overhauled-llugwych.pack.json.gz \
    --title "Forts Overhauled - Llugwych" --author "Cities Overhauled Team" --version 1.3
  ```

  The tool refuses to write a pack that does not rebuild every one of the author's files exactly, checked through the
  runtime's own reader (`test/formats/worldData/nexus_packs.test.js` rebuilds them again from the staging dump and
  over the player's ARENA2; `crates/tuo-world/tests/nexus_worlddata_pins.rs` reads the same pack in the Rust tree).

## Its dependencies, and what the port does about each

`daggerfall expanded textures` and `rmb resource pack` (both required): 16 prefab ids and DET archives 10009/10010/10022/10023/10025, stood in until NX4/NX5.

## Beside the other world-data mods

No other vendored mod ships these names. The switch is the port's `Enabled` (`src/systems/modSettings.js`),
read once as the game loads; off, the classic block stands - the pack is edits over the player's own files and copies
no classic bytes, so the original is always recoverable.
