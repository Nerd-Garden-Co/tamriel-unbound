# Village of Fishguard (Vanilla+) 1.4 - dotWayton (ported 1:1; the author's village vendored as one world-data pack, its two new blocks rebuilt from the player's own data)

**Village of Fishguard (Vanilla+) 1.4** for Daggerfall Unity 1.1.1, by
**dotWayton** (Nexus Daggerfall Unity mod 584; GUID `13a86f3c-45cc-40fe-b459-0430c60d23fc`;
ContactInfo "Lysandus Tomb Discord or Nexus Mods"). The mod's own description: "Adds a lore freindly handcrafted village in northern Betony with a dark secret.".

Nerd-Garden-Co handed the archive over on 2026-11-26 with the other Nexus mods on drive E (DIRECTIVE 16: "Ensure all
location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: "We have full permission from the owner of all mods listed"
(DIRECTIVE 16b). The archive carries no permissions block of its own; the author's contact line above is the
manifest's, verbatim.**

| file | sha256 (first 16) |
|---|---|
| the archive, `Village of Fishguard (Vanilla) 1.4-584-1-4-1776329642.zip` | `9727a481057dad07` |
| `Mods/village of fishguard (vanilla+).dfmod` (a Unity AssetBundle, the archive's one bundle) | `fef31a55e3aaecc8` |

## What the mod is

No code (the manifest lists no script). A NEW location, as the World Data Editor writes one: `locationnew-50602-19.json` -
Fishguard, a 1x2 fishing village in Betony (region 19; MapId 252118, LocationId 50602, 22 buildings: a general store, a
tavern and twenty houses, two of them for sale) with a natural cave under it ("Fishguard Caverns", LocationId 50603) - laid
out on two NEW blocks `FISHER02.RMB` and `FISHER03.RMB` (no classic block of the family exists) and one NEW dungeon block
`FIS00001.RDB` (the author's copy of Daggerfall's `DMA00002.RDB`, every model reference classic). Betony gains its
twenty-sixth location, past the twenty-five MAPS.BSA holds; the travel map lists it and a quest's Place reaches it by name.

## The author's file, corrected (NEXUS-PLAN 3.3 #3)

`locationnew-50602-19.json` is not strict JSON as the bundle carries it: two list items lack their trailing comma
(DFU's FullSerializer tolerates it; `JSON.parse` and serde do not). The port's copy carries the two commas and nothing
else - the bundle itself is never edited, and the change is recorded here byte for byte:

| | sha256 (first 16) |
|---|---|
| the bundle's TextAsset (5,471 bytes) | `04eb909ebd43e797` |
| with the two commas (5,473 bytes) | `8b1712eff79db5f3` |

- line 194: `"LocationId": 50602` -> `"LocationId": 50602,` (the twenty-first building's last field, before `"BuildingType"`)
- line 215: `"FISHER02.RMB"` -> `"FISHER02.RMB",` (the first of the two block names)

`test/formats/worldData/nexus_packs.test.js` applies exactly these two fixes to the staging dump's text, checks both
shas, and rebuilds the vendored pack byte for byte from the result.

## What is here

- `village-of-fishguard.dfmod.json` - the manifest, verbatim, as the bundle carries it.
- `WorldDataPack/village-of-fishguard.pack.json.gz` - every world-data file of the mod as the author's EDIT of Daggerfall's own
  data (`src/formats/worldData/worldDataPack.js`, WD3): a new block as the edit of the classic block nearest it on the
  ground (`FISHER02.RMB` over `ZZZZZZZ.RMB`, BLOCKS.BSA index 685; `FISHER03.RMB` over its sibling), a file with no
  classic self carried whole (base `w` - the new location and the dungeon block, their classic pieces still named by
  reference into the player's own BLOCKS.BSA, never written out). 4 files in 48 nodes, 37.3 KB gzipped (260.2 KB of
  text). Built from the staging dump's texts with the two commas above by the clone's own builder (NX2, 2026-11-26):

  ```
  buildPack({ classic: loadClassic(<ARENA2>), source: looseWorldData(<the four texts, locationnew corrected>),
    vendor: 'village-of-fishguard', mod: { title: 'Village of Fishguard (Vanilla+)', author: 'dotWayton', version: '1.4' } })
  ```

  (the CLI, `node tools/worldDataPackBuild.mjs <ARENA2> "Mods/village of fishguard (vanilla+).dfmod" village-of-fishguard
  <out> --title ... --author dotWayton --version 1.4`, reads the bundle as it is and stops at the missing commas.)
  The tool refuses to write a pack that does not rebuild every one of the author's files exactly, checked through the
  runtime's own reader (`test/formats/worldData/nexus_packs.test.js` rebuilds them again from the staging dump and
  over the player's ARENA2; `crates/tuo-world/tests/nexus_worlddata_pins.rs` reads the same pack in the Rust tree).

## Its dependencies, and what the port does about each

None declared. Every model the three blocks name is a classic ARCH3D record, every flat a classic archive (NX0's
inventory, `dump/_nonclassic_models.json`: nothing of this mod's past ARCH3D.BSA).

## Beside the other world-data mods

No other vendored mod ships these names or a location in Betony. The switch is the port's `Enabled`
(`src/systems/modSettings.js`), read once as the game loads; off, Betony has its twenty-five classic locations and the
blocks are not on the door - the pack is edits over the player's own files and copies no classic bytes, so the original
is always recoverable.
