# Locations_Overhauled_Privateers_Hold 2.1 - dotWayton (ported 1:1; the author's edits vendored as one world-data pack, every block rebuilt from the player's own data)

**Locations_Overhauled_Privateers_Hold 2.1** for Daggerfall Unity 1.1, by
**dotWayton** (Nexus Daggerfall Unity mod 491; GUID `fae2054c-2234-4f11-b24a-09fb066b04ec`;
ContactInfo "Lysandus Tomb Discord/Nexus"). The mod's own description: "Overhauls the Privateers Hold Exterrior Location as apart of the locations overhauled mod series.".

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16: "Ensure all
location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own; the author's contact line above is the
manifest's, verbatim.**

| file | sha256 (first 16) |
|---|---|
| the archive, `Locations Overhauled - Privateers Hold-491-2-1-1749066358.7z` | `bc1ece8f0305ee1d` |
| `Mods/locations_overhauled_privateers_hold.dfmod` (a Unity AssetBundle, the archive's one bundle) | `701271d14f9ffde4` |

## What the mod is

No code (the manifest lists no script). World data, as the World Data Editor writes it: `CUSTAA30.RMB`.

`CUSTAA30.RMB` is laid by one location: Privateer's Hold (Daggerfall, region 17, index 179).

## What is here

- `locations-overhauled-privateers-hold.dfmod.json` - the manifest, verbatim, as the bundle carries it.
- `WorldDataPack/locations-overhauled-privateers-hold.pack.json.gz` - every world-data file of the mod as the author's EDIT of Daggerfall's own
  data (`src/formats/worldData/worldDataPack.js`, WD3): a block of one of Daggerfall's own names as the edit of that
  block, a new block as the edit of the classic block nearest it, a location as the edit of the location MAPS.BSA
  holds, a file with no classic self (a building record) carried whole; every subrecord or building half the author
  copied out of Daggerfall named by reference into the player's own BLOCKS.BSA, never written out. 1 file in 0 nodes, 3.8 KB gzipped (18.4 KB of text), an edit of its classic self (no subrecords - the cleanest of the set).
  Built from the bundle by the clone's own builder (NX1, 2026-11-26):

  ```
  node tools/worldDataPackBuild.mjs <ARENA2> "Mods/locations_overhauled_privateers_hold.dfmod" locations-overhauled-privateers-hold \
    vendor/locations-overhauled-privateers-hold/WorldDataPack/locations-overhauled-privateers-hold.pack.json.gz \
    --title "Locations_Overhauled_Privateers_Hold" --author "dotWayton" --version 2.1
  ```

  The tool refuses to write a pack that does not rebuild every one of the author's files exactly, checked through the
  runtime's own reader (`test/formats/worldData/nexus_packs.test.js` rebuilds them again from the staging dump and
  over the player's ARENA2; `crates/tuo-world/tests/nexus_worlddata_pins.rs` reads the same pack in the Rust tree).

## Its dependencies, and what the port does about each

`rmb resource pack` (required, 19 prefab ids), stood in until NX4.

## Beside the other world-data mods

The archive's `Docs/LO-Doc` (an HTML readme) says, verbatim: "Exit/Entry door fixed / Redone Location / Removed the boat to avoid issues. Installation: Drag and drop the \"LO_Privateers_Hold.dfmod\" file to your \"StreamingAssets/Mods\" folder ... Bugs, reach out to me in the Lysandus discord or on the mod page. -.Wayton". The switch is the port's `Enabled` (`src/systems/modSettings.js`),
read once as the game loads; off, the classic block stands - the pack is edits over the player's own files and copies
no classic bytes, so the original is always recoverable.
