# Locations Overhauled - Shedungent 1.0 - Cities Overhauled Team (ported 1:1; the author's edits vendored as one world-data pack, every block rebuilt from the player's own data)

**Locations Overhauled - Shedungent 1.0** for Daggerfall Unity 1.1.1, by
**Cities Overhauled Team** (Nexus Daggerfall Unity mod 1262; GUID `92810867-d295-432b-b545-e1378ed2f8b5`;
ContactInfo "dotWayton on Nexus"). The mod's own description: "Overhauls the exterior and castle of Shedungent".

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16: "Ensure all
location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own; the author's contact line above is the
manifest's, verbatim.**

| file | sha256 (first 16) |
|---|---|
| the archive, `Locations Overhauled   Shedungent-1262-1-1777081648.zip` | `2358e7392f260f3c` |
| `Mods/locations overhauled - shedungent.dfmod` (a Unity AssetBundle, the archive's one bundle) | `749799cd39b044ca` |

## What the mod is

No code (the manifest lists no script). World data, as the World Data Editor writes it: `CUSTAA19.RMB`.

`CUSTAA19.RMB` is laid by one location: Shedungent (Wrothgarian Mountains, region 16, index 695), the main quest's 1x1 castle.

## What is here

- `locations-overhauled-shedungent.dfmod.json` - the manifest, verbatim, as the bundle carries it.
- `WorldDataPack/locations-overhauled-shedungent.pack.json.gz` - every world-data file of the mod as the author's EDIT of Daggerfall's own
  data (`src/formats/worldData/worldDataPack.js`, WD3): a block of one of Daggerfall's own names as the edit of that
  block, a new block as the edit of the classic block nearest it, a location as the edit of the location MAPS.BSA
  holds, a file with no classic self (a building record) carried whole; every subrecord or building half the author
  copied out of Daggerfall named by reference into the player's own BLOCKS.BSA, never written out. 1 file in 2 nodes, 10.0 KB gzipped (39.9 KB of text).
  Built from the bundle by the clone's own builder (NX1, 2026-11-26):

  ```
  node tools/worldDataPackBuild.mjs <ARENA2> "Mods/locations overhauled - shedungent.dfmod" locations-overhauled-shedungent \
    vendor/locations-overhauled-shedungent/WorldDataPack/locations-overhauled-shedungent.pack.json.gz \
    --title "Locations Overhauled - Shedungent" --author "Cities Overhauled Team" --version 1.0
  ```

  The tool refuses to write a pack that does not rebuild every one of the author's files exactly, checked through the
  runtime's own reader (`test/formats/worldData/nexus_packs.test.js` rebuilds them again from the staging dump and
  over the player's ARENA2; `crates/tuo-world/tests/nexus_worlddata_pins.rs` reads the same pack in the Rust tree).

## Its dependencies, and what the port does about each

none declared; the block names 19 model ids no ARCH3D.BSA has (RMB Resource Pack 0.3.0 / Daggerfall Expanded Textures 1.3.0 prefabs - NEXUS-PLAN section 1), stood in by the port until NX4/NX5 land the packs' own meshes.

## Beside the other world-data mods

No other vendored mod ships these names. The switch is the port's `Enabled` (`src/systems/modSettings.js`),
read once as the game loads; off, the classic block stands - the pack is edits over the player's own files and copies
no classic bytes, so the original is always recoverable.
