# Guilds Overhauled - Thieves 1.1 - Cities Overhauled Team (ported 1:1; the author's edits vendored as one world-data pack, every block rebuilt from the player's own data)

**Guilds Overhauled - Thieves 1.1** for Daggerfall Unity 1.1.1, by
**Cities Overhauled Team** (Nexus Daggerfall Unity mod 732; GUID `602d0a72-8ea2-486c-abe5-198b970abfc1`;
ContactInfo "dotWayton on Nexus"). The mod's own description: "Overhauls the Thieves guilds base of operations across the Iliac Bay.".

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16: "Ensure all
location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own; the author's contact line above is the
manifest's, verbatim.**

| file | sha256 (first 16) |
|---|---|
| the archive, `Guilds_Overhauled_Thieves-732-1-1-1777108472.zip` | `7f9058a2c373e3da` |
| `Mods/guilds overhauled thieves.dfmod` (a Unity AssetBundle, the archive's one bundle) | `48cd9e56b4f70abb` |

## What the mod is

No code (the manifest lists no script). World data, as the World Data Editor writes it: `THIEAM00.RMB`, `THIEAL00.RMB`.

MAPS.BSA lays `THIEAM00` in 336 towns (Bubyrydata, Berbehus, Morenanu ...) and `THIEAL00` in 338 (Berbaaqnia, Kaloguja, Mogandaton ...).

## What is here

- `guilds-overhauled-thieves.dfmod.json` - the manifest, verbatim, as the bundle carries it.
- `WorldDataPack/guilds-overhauled-thieves.pack.json.gz` - every world-data file of the mod as the author's EDIT of Daggerfall's own
  data (`src/formats/worldData/worldDataPack.js`, WD3): a block of one of Daggerfall's own names as the edit of that
  block, a new block as the edit of the classic block nearest it, a location as the edit of the location MAPS.BSA
  holds, a file with no classic self (a building record) carried whole; every subrecord or building half the author
  copied out of Daggerfall named by reference into the player's own BLOCKS.BSA, never written out. 2 files in 60 nodes, 18.8 KB gzipped (88 KB of text), both edits of their classic selves.
  Built from the bundle by the clone's own builder (NX1, 2026-11-26):

  ```
  node tools/worldDataPackBuild.mjs <ARENA2> "Mods/guilds overhauled thieves.dfmod" guilds-overhauled-thieves \
    vendor/guilds-overhauled-thieves/WorldDataPack/guilds-overhauled-thieves.pack.json.gz \
    --title "Guilds Overhauled - Thieves" --author "Cities Overhauled Team" --version 1.1
  ```

  The tool refuses to write a pack that does not rebuild every one of the author's files exactly, checked through the
  runtime's own reader (`test/formats/worldData/nexus_packs.test.js` rebuilds them again from the staging dump and
  over the player's ARENA2; `crates/tuo-world/tests/nexus_worlddata_pins.rs` reads the same pack in the Rust tree).

## Its dependencies, and what the port does about each

none declared.

## Beside the other world-data mods

Beautiful Villages ships `THIEAM00`, Beautiful Cities `THIEAL00`; this mod wins over both (`WORLD_DATA_PRIORITY` 33). The switch is the port's `Enabled` (`src/systems/modSettings.js`),
read once as the game loads; off, the classic block stands - the pack is edits over the player's own files and copies
no classic bytes, so the original is always recoverable.
