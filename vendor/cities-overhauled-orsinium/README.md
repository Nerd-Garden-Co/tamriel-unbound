# Cities Overhauled - Orsinium 1.7 - Cities Overhauled Team (ported 1:1; the author's edits vendored as one world-data pack, every block rebuilt from the player's own data)

**Cities Overhauled - Orsinium 1.7 (the archive's name says 1.6)** for Daggerfall Unity 1.1.1, by
**Cities Overhauled Team** (Nexus Daggerfall Unity mod 567; GUID `3f1b562f-058d-42e5-904b-7da5eab60157`;
ContactInfo "dotWayton on Nexus or Lysandus Tomb Discord"). The mod's own description: "Overhauls orsinium into a full city!".

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16: "Ensure all
location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own; the author's contact line above is the
manifest's, verbatim.**

| file | sha256 (first 16) |
|---|---|
| the archive, `Cities Overhauled - Orsinium 1.6-567-1-7-1775904693.zip` | `9ac35c0aac48bdd8` |
| `Mods/cities overhauled - orsinium.dfmod` (a Unity AssetBundle, the archive's one bundle) | `508235d130eb76fa` |

## What the mod is

No code (the manifest lists no script). World data, as the World Data Editor writes it: `location-26-18`, `ARMROS01.RMB`, `CUSTAA09.RMB`, `FIGHOS01.RMB`, `GENROS01.RMB`, `MARKOS00.RMB`, `RESIOS01.RMB`, `WALLOS08.RMB`, `WALLOS09.RMB`, `WALLOS10.RMB`, `WALLOS11.RMB`.

`location-26-18.json` is Orsinium (Orsinium Area, region 26, index 18, mapId 19021260): the classic 1x1 `CUSTAA09` grown into a 6x5 city of 30 blocks - the ten here, and classic `WALLAA00-07`, `RESIAS00-02`, `LIBRAL00`, `BANKAL00` (with Beautiful Cities on, its rebuilds of those names stand there, as in the author's own game).

## What is here

- `cities-overhauled-orsinium.dfmod.json` - the manifest, verbatim, as the bundle carries it.
- `WorldDataPack/cities-overhauled-orsinium.pack.json.gz` - every world-data file of the mod as the author's EDIT of Daggerfall's own
  data (`src/formats/worldData/worldDataPack.js`, WD3): a block of one of Daggerfall's own names as the edit of that
  block, a new block as the edit of the classic block nearest it, a location as the edit of the location MAPS.BSA
  holds, a file with no classic self (a building record) carried whole; every subrecord or building half the author
  copied out of Daggerfall named by reference into the player's own BLOCKS.BSA, never written out. 11 files in 130 nodes, 24.0 KB gzipped (119 KB of text); the location an edit of its classic self, `CUSTAA09` an edit of its classic self, the nine `*OS*` names edits of the classic block each is nearest to.
  Built from the bundle by the clone's own builder (NX1, 2026-11-26):

  ```
  node tools/worldDataPackBuild.mjs <ARENA2> "Mods/cities overhauled - orsinium.dfmod" cities-overhauled-orsinium \
    vendor/cities-overhauled-orsinium/WorldDataPack/cities-overhauled-orsinium.pack.json.gz \
    --title "Cities Overhauled - Orsinium" --author "Cities Overhauled Team" --version 1.7
  ```

  The tool refuses to write a pack that does not rebuild every one of the author's files exactly, checked through the
  runtime's own reader (`test/formats/worldData/nexus_packs.test.js` rebuilds them again from the staging dump and
  over the player's ARENA2; `crates/tuo-world/tests/nexus_worlddata_pins.rs` reads the same pack in the Rust tree).

## Its dependencies, and what the port does about each

`daggerfall expanded textures` and `rmb resource pack` (both required): 73 prefab ids and the DET billboard archives 10010-10026, stood in until NX4/NX5.

## Beside the other world-data mods

`CUSTAA09.RMB` carries FullSerializer's `\0` escape in its AutoMapData; the builder reads it as FullSerializer does. The switch is the port's `Enabled` (`src/systems/modSettings.js`),
read once as the game loads; off, the classic block stands - the pack is edits over the player's own files and copies
no classic bytes, so the original is always recoverable.
