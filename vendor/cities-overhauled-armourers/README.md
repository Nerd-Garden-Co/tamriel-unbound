# Cities Overhauled - Armourers 1.2.1 - Cities Overhauled - Team (ported 1:1; the author's edits vendored as one world-data pack, every block rebuilt from the player's own data)

**Cities Overhauled - Armourers 1.2.1** for Daggerfall Unity 1.1.1, by
**Cities Overhauled - Team** (Nexus Daggerfall Unity mod 485; GUID `c6a26b5f-05b1-403c-a5a2-3505e23c833d`;
ContactInfo "dotWayton on Nexus or Lysandus Tomb Discord"). The mod's own description: "Overhauls armourer blocks across High Rock & Hammerfell".

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16: "Ensure all
location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own; the author's contact line above is the
manifest's, verbatim.**

| file | sha256 (first 16) |
|---|---|
| the archive, `Cities Overhauled Armourers 1.2.1 (Vanilla)-485-1-2-1-1775355881.zip` | `0b02b8a0657fc8d2` |
| `Mods/cities overhauled - armourers.dfmod` (a Unity AssetBundle, the archive's one bundle) | `468bff502334c9f2` |

## What the mod is

No code (the manifest lists no script). World data, as the World Data Editor writes it: `ARMRAL00.RMB`, `ARMRAL01.RMB`, `ARMRAL02.RMB`, `ARMRAM00.RMB`, `ARMRAM01.RMB`, `ARMRAM02.RMB`, `ARMRBL00.RMB`, `ARMRBL01.RMB`, `ARMRBM00.RMB`, `ARMRGL00.RMB`, `ARMRGM00.RMB`, `ARMRGM01.RMB`, `ARMRGM01.RMB-223-building9`.

MAPS.BSA lays ARMRAL00 in 128 towns (Jaluh-Thar ...), ARMRAL01 136, ARMRAL02 127, ARMRAM00 94, ARMRAM01 85, ARMRAM02 83, ARMRBL00 15, ARMRBL01 11, ARMRBM00 6 (Mesopada ...), ARMRGL00 15, ARMRGM00 7, ARMRGM01 19 (Cudakasa ...). `ARMRGM01.RMB-223-building9.json` replaces building 9 of `ARMRGM01` - 223 is its index in BLOCKS.BSA (DFU's `<block>-<index>-building<n>` law), checked by the test.

## What is here

- `cities-overhauled-armourers.dfmod.json` - the manifest, verbatim, as the bundle carries it.
- `WorldDataPack/cities-overhauled-armourers.pack.json.gz` - every world-data file of the mod as the author's EDIT of Daggerfall's own
  data (`src/formats/worldData/worldDataPack.js`, WD3): a block of one of Daggerfall's own names as the edit of that
  block, a new block as the edit of the classic block nearest it, a location as the edit of the location MAPS.BSA
  holds, a file with no classic self (a building record) carried whole; every subrecord or building half the author
  copied out of Daggerfall named by reference into the player's own BLOCKS.BSA, never written out. 13 files in 285 nodes, 85.5 KB gzipped (454 KB of text); twelve blocks are edits of their classic selves, the building file is carried whole (base `w`, its halves still references and rows).
  Built from the bundle by the clone's own builder (NX1, 2026-11-26):

  ```
  node tools/worldDataPackBuild.mjs <ARENA2> "Mods/cities overhauled - armourers.dfmod" cities-overhauled-armourers \
    vendor/cities-overhauled-armourers/WorldDataPack/cities-overhauled-armourers.pack.json.gz \
    --title "Cities Overhauled - Armourers" --author "Cities Overhauled - Team" --version 1.2.1
  ```

  The tool refuses to write a pack that does not rebuild every one of the author's files exactly, checked through the
  runtime's own reader (`test/formats/worldData/nexus_packs.test.js` rebuilds them again from the staging dump and
  over the player's ARENA2; `crates/tuo-world/tests/nexus_worlddata_pins.rs` reads the same pack in the Rust tree).

## Its dependencies, and what the port does about each

none declared.

## Beside the other world-data mods

Beautiful Cities ships ARMRAL00-02, ARMRBL00-01, ARMRGL00 and Beautiful Villages ARMRAM00-02, ARMRBM00, ARMRGM00-01; this mod wins over both (`WORLD_DATA_PRIORITY` 30). The switch is the port's `Enabled` (`src/systems/modSettings.js`),
read once as the game loads; off, the classic block stands - the pack is edits over the player's own files and copies
no classic bytes, so the original is always recoverable.
