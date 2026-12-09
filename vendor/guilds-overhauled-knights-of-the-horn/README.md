# Guilds Overhauled - Knights of the Horn 1.0 - Cities Overhauled Team (ported 1:1; the author's edits vendored as one world-data pack, every block rebuilt from the player's own data)

**Guilds Overhauled - Knights of the Horn 1.0** for Daggerfall Unity 1.1.1, by
**Cities Overhauled Team** (Nexus Daggerfall Unity mod 1271; GUID `aa8ca9d4-b84e-4ecf-b63d-a190b5eb7861`;
ContactInfo "dotWayton"). The mod's own description: "Overhauls the key interiors of and the exteriors relating to the militaristic order of the Knights of the Horn".

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16: "Ensure all
location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own; the author's contact line above is the
manifest's, verbatim.**

| file | sha256 (first 16) |
|---|---|
| the archive, `Guilds Overhauled - KotH-1271-1-1777841829.zip` | `401f63e3d5280843` |
| `Mods/guilds overhauled - knights of the horn.dfmod` (a Unity AssetBundle, the archive's one bundle) | `03e1ac7a5fc2e18b` |

## What the mod is

No code (the manifest lists no script). World data, as the World Data Editor writes it: `KHORAL00.RMB`, `KHORAL01.RMB`.

MAPS.BSA lays `KHORAL00` in 5 towns (Lainlyn, Sedena-Hassi, Syrius ...) and `KHORAL01` in 2 (Rhanopa-Hassi, Akhera-Korom).

## What is here

- `guilds-overhauled-knights-of-the-horn.dfmod.json` - the manifest, verbatim, as the bundle carries it.
- `WorldDataPack/guilds-overhauled-knights-of-the-horn.pack.json.gz` - every world-data file of the mod as the author's EDIT of Daggerfall's own
  data (`src/formats/worldData/worldDataPack.js`, WD3): a block of one of Daggerfall's own names as the edit of that
  block, a new block as the edit of the classic block nearest it, a location as the edit of the location MAPS.BSA
  holds, a file with no classic self (a building record) carried whole; every subrecord or building half the author
  copied out of Daggerfall named by reference into the player's own BLOCKS.BSA, never written out. 2 files in 41 nodes, 17.6 KB gzipped (79 KB of text), both edits of their classic selves.
  Built from the bundle by the clone's own builder (NX1, 2026-11-26):

  ```
  node tools/worldDataPackBuild.mjs <ARENA2> "Mods/guilds overhauled - knights of the horn.dfmod" guilds-overhauled-knights-of-the-horn \
    vendor/guilds-overhauled-knights-of-the-horn/WorldDataPack/guilds-overhauled-knights-of-the-horn.pack.json.gz \
    --title "Guilds Overhauled - Knights of the Horn" --author "Cities Overhauled Team" --version 1.0
  ```

  The tool refuses to write a pack that does not rebuild every one of the author's files exactly, checked through the
  runtime's own reader (`test/formats/worldData/nexus_packs.test.js` rebuilds them again from the staging dump and
  over the player's ARENA2; `crates/tuo-world/tests/nexus_worlddata_pins.rs` reads the same pack in the Rust tree).

## Its dependencies, and what the port does about each

none declared.

## Beside the other world-data mods

Beautiful Cities ships both names; this mod wins (`WORLD_DATA_PRIORITY` 32 over 20). The switch is the port's `Enabled` (`src/systems/modSettings.js`),
read once as the game loads; off, the classic block stands - the pack is edits over the player's own files and copies
no classic bytes, so the original is always recoverable.
