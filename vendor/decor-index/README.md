# decor-index - the display-decor curation index (DECOR-A, DIRECTIVE 46)

The owner (2026-11-29): "make sure all art assets like the shields and others are added to the tooling and players decor
setups so they can put shields and weapons on the wall of their homes or guild complexes. only ones that make sense and
can work as decor, can be functional decor too as in you can take the weapon off the wall to use it and put it back on
as display."

This folder is DATA the port's own lane wrote - no mod, no art of its own, no switch. **Licence: the port's own index
(TUO), over art it only names by number or path; every cited picture, model or mesh keeps its own pack's permission
(the `sources` rows carry each README's licence line).**

- `decor-index.json` - every item template (Daggerfall's 288, the vendored packs' and the port's own), the arms flats of
  TEXTURE.207, Daggerfall's free-standing dungeon pieces and fixture models, the RMB Resource Pack's stand-ins, Weapon
  Sheathing's scabbard meshes, Raven Wright's Nexus source meshes and Diverse Weapons' first-person families - one row
  each with `verdict` (`decor` / `not`) and `why`, the world `looks` it hangs or stands as, the `display` fixtures it
  fits (wall hook / rack / stand / shelf / case / floor), a `size` class (the catalogue's small / medium / large over a
  radius in metres), `functional` (DECOR-B's take-down-to-use law) and the ItemGroups row behind it; `fixtures` (the
  models DECOR-B hangs slots on, with their slots); `sources` (every vendor folder, public art folder, ARENA2 archive and
  design-dir pack walked, with its provenance line and a verdict of its own, plus the packs not landed yet as `pending`);
  `counts` (what `test/tools/decorIndex.test.js` pins).
- `rw-palette.json` - the Raven Wright palette (DIRECTIVE 41, `docs/rw-palette.md` in the tool) over the decor rows:
  `fixtures` (slots), `mounts` (an item hung or stood, with its material / variant / scale / spin settings) and `art`
  (the art-only pieces). ONE LAW, TWO PLACERS: a record Raven Wright places (`placed_by: "rw"`, `record.display` the index
  row) reaches the same display law the player placer does (DECOR-B).

Rebuild after a pack lands (M2-3, M2-8, M2-13, MB-I, ...): `ARENA2_PATH=... node tools/decorIndex.mjs --write`
(`tools/lib/decorIndexRules.mjs` holds the verdict rules; a new pack's categorical verdict goes in `SOURCE_RULES`, a new
item's in `TEMPLATE_RULES`). A pack on disk but not yet in HEAD (another lane's, uncommitted) is left out with
`--skip vendor/a,vendor/b` (or `DECOR_INDEX_SKIP`) and listed as `pending`; a folder without a README is left out the
same way, since git is PowerShell-only on the build box and the builder is told rather than asking. Check: `node tools/decorIndexValidate.mjs`; `node tools/decorIndex.mjs` without `--write`
proves the committed files match a fresh build. The size of a classic flat is the catalogue's own (`scaledBillboardSize`),
a loose picture's is its pixels at `GLOBAL_SCALE`, a model's is its ARCH3D radius.

The rule, restated: an asset qualifies when it has a WORLD look - a pack or world picture, a flat, a model or a mesh.
Shield Widget's 600, Weapon Widget's, Tome of Battle Addendum's and the first-person arm sets are drawn from the player's
eye at the bottom of the screen and read wrong on a wall: `not`, with the shields still hanging through their item
pictures and meshes. Nothing new is drawn (ASSET RULE).
