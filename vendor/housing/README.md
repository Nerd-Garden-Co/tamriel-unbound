# vendor/housing - the player-housing catalogues

The port's own data for PLAYER HOUSING (HOUSING-DESIGN.md), written by the tools named below over the vendored packs; nothing here is a mod's.

| file | lane | written by | what |
|---|---|---|---|
| `hotspots.json` | M2-13 | `tools/housingHotspots.mjs` | per DFU building type, the furnishings of a Rosy's Residences interior by family (bed, storage, shelf, furniture, light, boxes, books, clothing, misc, arms, treasure, decor, rosy-small/medium/large, rosy-flat): `median` is the hotspot set a shell opens at tier 1, `upper` what the unlock tier opens, `max` the most any layout held. Reduced from the 4,277 layouts of `vendor/rosys-residences/` (`facts.json`). |
| `rw-palette.json` | M2-13 | `tools/housingPalette.mjs` | the Raven Wright palette (DIRECTIVE 41): one `building` kit per hotspot family and one `fixture` per catalogue piece (the three classic beds, Rosy's 71 prefabs, DECOR-A's display fixtures), each with its tier, rank, recipe and gold price as `src/systems/housing/construction/catalogue.js` prices it; validated with `scripts/assets/validate_palette.py`. |
| `bay-steads.json` | HOUSE-BAY | `tools/baySteads.mjs` | the Bay's house plots (HOUSE-BAY's file; see its report). |
| `home-footprints.json` | HOME-CLAIM-PRICE | `tools/homeFootprints.mjs` | the ground every house a client offers stands on, per town and per layout the vendored layout mods can lay it in (`vendors` bitmasks; 0 is Daggerfall's own), read through the world-data door with the core world-data mods on as the room serves them; the account service prices a home claim and a guild hall from it (`backend-go/internal/homeprice`, the same bytes). `inputs` and `arena2` are the sha256 of every file the dump read; `cases` are sampled houses at the door's own price, replayed by both ends. |

Author: Tamriel Unbound (TUO) - the project's own data, written by lanes M2-13 and HOUSE-BAY; every piece, flat and model it names keeps its own pack's permission (Rosy's Residences, Basic Roads, DECOR-A's display fixtures - their rows in the design notes).

The construction law that reads the first two: `src/systems/housing/construction/` (JS) and `crates/tuo-net-law/src/construction/` (Rust), pinned against each other (`crates/tuo-net-law/tests/pins/construction.json`). Every number is a `housing.*` tunable (JS) / `netlaw.housing.construction.*` (Rust), G under DIRECTIVE 47.

Re-run `node tools/housingHotspots.mjs --write` and `node tools/housingPalette.mjs --write` after the Residences pack or the catalogue changes; without `--write` each tool compares and reports.
Re-run `ARENA2_PATH=/path/to/arena2 node tools/homeFootprints.mjs --write` (about ten minutes) after a world-data pack, a world-data mod's switch, the door's house reading or the home price law changes, then copy the file to `backend-go/internal/homeprice/data/home-footprints.json` and move the sha256 both tests pin (`test/systems/homefootprints.test.js`, `internal/homeprice/homeprice_test.go`); `--check` compares without writing.
