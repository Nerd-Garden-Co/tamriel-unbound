# Seasons of the Iliac Bay 1.2 - RosyTheRascal (ported 1:1; the 372 textures vendored as the author drew them)

**Seasons of the Iliac Bay 1.2** for Daggerfall Unity, by **RosyTheRascal** (shipped archive
`Seasons of The Iliac Bay (Windows)-1377-1-2-1-2026-09-21T07-24` from E:\Mods2, Nexus mod 1377; the bundle
`seasons of the iliac bay.dfmod`, GUID `25064a75-7e50-40b0-9d08-e2c3418f0940`). The mod's own description (its
manifest): "Implements custom textures and behavior for Spring, Autumn and Winter seasons": the woodland, hills,
haunted-woodland and mountain nature flats - the trees, rocks and plants of `TEXTURE.504` to `TEXTURE.510` - take
autumn colour in Fall, flowers in Spring and snow in Winter, drawn at 3.1 times their classic size in the wilds and
3.5 times in town. Contact, per its manifest: the Lysandus' Tomb DFU mod server.

**Permission: granted.** Two records: the author's permission to Nerd-Garden-Co of 2026-09-05 ("The next mod I
want to implement 1:1 is this. also have permission.", the design notes), and the owner's
record of 2026-11-29 (DIRECTIVE 40: "permissions have been give on all mods"; DIRECTIVE 42 / MODS2-PLAN row M2-4:
"pull the 372 textures now that we have permission"). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

- `seasons-of-the-iliac-bay.dfmod.json` - the 1.2 manifest, verbatim (title, version, author, contact, GUID, and the
  374-entry file list the script reads its textures off: 372 textures in eleven `Textures/<Folder>/` sets, the
  script, and the manifest itself). Ten of the eleven folders spell the extension `.PNG` in that list and `TempW`
  spells it `.png`; the files below are carried as `.png` throughout - the script matches the NAME without its
  extension, case-blind, so the stem is what it reads.
- `Textures/<Folder>/<Name>.png` - the 372 textures, one file a Texture2D of the bundle, written by
  `tools/seasonsIliacBayExtract.mjs` with the tree's own UnityFS reader (`src/formats/unity/unityBundle.js`): the
  texel out as an INDEXED PNG where it fits a palette (354 do) and RGBA where it does not (18), each read back and
  compared drawn pixel for drawn pixel before it was written. Nothing is resampled, recoloured or redrawn; the file
  on disk is the author's picture. Run without `--write` the tool proves the tree carries the bundle byte for byte.
- `il/Seasons_of_the_Iliac_Bay.il.txt` - the DLL's every method body as CIL (`tools/ilDump.py`), the record the
  port's law is read off. The DLL itself (29,184 bytes, sha256 `1118c3a6ba63b26c11ad3d38b7be595c699ad8f16e1d13628e9bbbd972bac6f5`)
  is READ and NEVER RUN, and is not carried.
- This note.

| File | sha256 |
|---|---|
| the bundle, `seasons of the iliac bay.dfmod` (1,208,332 bytes) | `0c3d1563896d242f024f413da6b31ba0d67910b316906ebea8aad95510f8dcb2` |

The eleven folders (prefix -> folder -> season and archive, the script's own tables):

| Prefix | Folder | Season | Archive | Files | Records | Beyond record 31 |
|---|---|---|---|---|---|---|
| A | HauntedF | Fall | 508 | 33 | 0-32 | A32 |
| B | HauntedS | Spring | 508 | 32 | 1-32 | B32 |
| C | HauntedW | Winter | 509 | 32 | 1-32 | C32 |
| D | HillsF | Fall | 506 | 32 | 0-31 | - |
| E | HillsS | Spring | 506 | 38 | 0-37 | E32-E37 |
| F | HillsW | Winter | 507 | 32 | 0-31 | - |
| G | MountainF | Fall | 510 | 33 | 0-32 | G32 |
| H | MountainsS | Spring | 510 | 36 | 0-35 | H32-H35 |
| I | TempF | Fall | 504 | 34 | 0-33 | I32, I33 |
| J | TempS | Spring | 504 | 38 | 0-37 | J32-J37 |
| K | TempW | Winter | 505 | 32 | 0-31 | - |

Every classic nature archive has 32 records (0-31), and every folder carries records 1-31, so every season's atlas
builds (the script's all-or-nothing rule) against the real ARENA2 counts. The files past record 31 (24 of them) are
carried because the manifest names them and never drawn: no archive has such a record, in the wilds or in town.

## Why the textures are here now (and were not at 1.1)

At 1.1 the textures stayed out: they are seasonal repaints of Daggerfall's own flats - the same silhouettes with new
colour - and the design notes names a re-shaded sprite that keeps the original silhouette as game
data. The same doctrine's one exception (VE4, Nerd-Garden-Co, 2026-10-05: Daggerfall's own textures, repainted by
the mod's author, carried on the owner's approval) is what Vanilla Enhanced ships under, and the owner's record of
2026-11-29 puts this mod under it too. `test/tooling/doctrine.test.js` carries the `vendor/seasons-iliac-bay/Textures/`
row with that mark, derived from the manifest: every picture the manifest names is here and nothing else is.

## How the textures reach the game

`src/systems/seasonsIliacBayAssets.js` answers SeasonHelper's one question - the textures whose name starts with a
prefix, each with its size - from three sources, in this order:

1. the player's own **`seasons of the iliac bay.dfmod`** attached through the **Your own textures** pick (any
   version; the manifest inside identifies the mod and a version other than 1.2 is warned);
2. the player's own **`Textures/`** folders as loose PNGs through the same pick;
3. **the vendored pack** (`src/systems/seasonsIliacBayPack.js`), the default every install has.

The mod's switch is in the Enhanced menu's Mods pane (on by default - a DFU mod is on by being installed).

## The script at 1.2

`SeasonHelper` was read off the IL method by method (`il/`) and ported to `src/systems/seasonsIliacBay.js` (the
1.1 half: the five events, the per-season atlases, the record checks, the 3.1x size) and
`src/systems/seasonsIliacBayLocation.js` (the 1.2 half: `StreamingWorld.OnUpdateLocationGameObject` wired, the
location's batches remapped to the season's pictures minus the prefix's excluded records at 3.5x, the `TEXTURE.301`
block flats re-materialised - `511_22` in Winter, lowered 0.85 and aligned to the terrain). What 1.2 still leaves
unreachable (the terrain remap with its organic jitter, the file loader) is recorded in both files.
the design notes is the page.

## Verification

- `test/systems/seasonsIliacBay.test.js` - the 1.1 half (tables, parsers, record sets, size, state machine, events,
  the bundle reader), the vendor tree (the manifest, the 372 files, the IL).
- `test/systems/seasonsIliacBay12.test.js` - the 1.2 half (the excluded sets, the location map and size, the block
  flat parse and replacement, the bottom offset and the alignment), the vendored source arm, and - with ARENA2 - every
  season's record set over the vendored files against the real record counts.
- `test/tools/seasonsIliacBayExtract.test.js` - the extractor's disk twin (the bundle gives the tree byte for byte,
  where the shipped bundle is on the machine).
- Rust: `crates/tuo-assets/src/{seasons,seasons_location,seasons_pack}.rs`, pinned by `tests/seasons_pins.rs` and
  `tests/seasons12_pins.rs` over the JS dumps `tests/pins/seasons{,12}.json`.
