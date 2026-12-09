# Guilds Overhauled - Dark Brotherhood 1.1 - Cities Overhauled Team (ported 1:1; the author's edits vendored as one world-data pack, every block rebuilt from the player's own data)

**Guilds Overhauled - Dark Brotherhood 1.1** for Daggerfall Unity 1.1.1, by
**Cities Overhauled Team** (Nexus Daggerfall Unity mod 1250; GUID `b6c7b7e2-6577-4757-9b65-0069e2a42102`;
ContactInfo "dotWayton on Nexus"). The mod's own description: "Overhauls the Dark Brotherhood's base of operations in DFU".

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16: "Ensure all
location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own; the author's contact line above is the
manifest's, verbatim.**

| file | sha256 (first 16) |
|---|---|
| the archive, `Guilds Overhauled - Dark Brotherhood-1250-1-1-1777252868.zip` | `2bc5d668d49135ba` |
| `Mods/guilds overhauled - dark brotherhood.dfmod` (a Unity AssetBundle, the archive's one bundle) | `725b7067a28b3d1d` |

## What the mod is

No code (the manifest lists no script). World data, as the World Data Editor writes it: `DARKAA00.RMB`, `DARKAA01.RMB`, `DARKAA02.RMB`, `DARKAB00.RMB`, `DARKAB01.RMB`, `DARKAB02.RMB`.

MAPS.BSA lays `DARKAA00` in 218 towns (Rhogila, Mettula, Agogurana ...), `DARKAA01` in 236 (Javenia ...), `DARKAA02` in 209 (Berbaaqnia ...); `DARKAB00-02` are variants no classic town lays - served only where a town pack lays them.

## What is here

- `guilds-overhauled-dark-brotherhood.dfmod.json` - the manifest, verbatim, as the bundle carries it.
- `WorldDataPack/guilds-overhauled-dark-brotherhood.pack.json.gz` - every world-data file of the mod as the author's EDIT of Daggerfall's own
  data (`src/formats/worldData/worldDataPack.js`, WD3): a block of one of Daggerfall's own names as the edit of that
  block, a new block as the edit of the classic block nearest it, a location as the edit of the location MAPS.BSA
  holds, a file with no classic self (a building record) carried whole; every subrecord or building half the author
  copied out of Daggerfall named by reference into the player's own BLOCKS.BSA, never written out. 6 files in 158 nodes, 68.4 KB gzipped (335 KB of text); five blocks are edits of their classic selves, `DARKAB01` an edit of the pack's own `DARKAB00`.
  Built from the bundle by the clone's own builder (NX1, 2026-11-26):

  ```
  node tools/worldDataPackBuild.mjs <ARENA2> "Mods/guilds overhauled - dark brotherhood.dfmod" guilds-overhauled-dark-brotherhood \
    vendor/guilds-overhauled-dark-brotherhood/WorldDataPack/guilds-overhauled-dark-brotherhood.pack.json.gz \
    --title "Guilds Overhauled - Dark Brotherhood" --author "Cities Overhauled Team" --version 1.1
  ```

  The tool refuses to write a pack that does not rebuild every one of the author's files exactly, checked through the
  runtime's own reader (`test/formats/worldData/nexus_packs.test.js` rebuilds them again from the staging dump and
  over the player's ARENA2; `crates/tuo-world/tests/nexus_worlddata_pins.rs` reads the same pack in the Rust tree).

## Its dependencies, and what the port does about each

none declared.

## Beside the other world-data mods

Beautiful Cities ships all six names; this mod loads after it in DFU's default order and wins (`WORLD_DATA_PRIORITY` 31 over 20). The switch is the port's `Enabled` (`src/systems/modSettings.js`),
read once as the game loads; off, the classic block stands - the pack is edits over the player's own files and copies
no classic bytes, so the original is always recoverable.
