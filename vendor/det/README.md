# Daggerfall Expanded Textures 1.3.0 - Ninelan-Ruinar (the referenced subset on the web, the whole bundle in the desktop build; three of its models vendored as data)

**daggerfall expanded textures 1.3.0** (DET) for Daggerfall Unity ([Nexus mod 307](https://www.nexusmods.com/daggerfallunity/mods/307)),
ModAuthor "Ninelan-Ruinar", ContactInfo (null), GUID `00272292-acc6-4e51-ba4c-3a3e89199609`, no dependencies. The archive carries
no readme; its upload is "DET - Standard release 307 1.3", 2026-09-11.

The owner handed the archive over on 2026-11-26 with the other Nexus mods of DIRECTIVE 16 ("On drive E you have several
nexus mods to implement into the game ... Ensure all location asset replacements are done 100% and cleanly"). Two of the
vendored location overhauls require it (Cities Overhauled - Orsinium, Forts Overhauled - Llugwych): their blocks lay its
billboard archives 10009-10026 and its models 45011, 45047 and 45052.

**Permission: Nerd-Garden-Co confirmed 2026-11-26: full permission from the owner of all mods listed.** The archive carries
no readme and no permissions block; what it says of itself is the manifest's author line above, carried as the credit
(NEXUS-PLAN section 2: "Ninelan-Ruinar" / (null)). Credits ride into the game's credits ledger (`src/ui/credits.js`).

| file | sha256 (first 16) |
|---|---|
| the archive, `DET - Standard release 307 1.3 2026-09-11T15-47Z 5eAArYZRc.zip` (10,423,269 bytes) | `d6380f7e9aa1c803` |
| `daggerfall expanded textures.dfmod` (a Unity 2019.4.40f1 AssetBundle, the archive's one file, 13,718,375 bytes) - here, byte for byte | `46d7781b70b875b4` |

## What the mod is

2,336 Texture2D objects (RGBA32 2,025, DXT1 215, DXT5 96): billboards over the archives 10002-10038, 10044, 10060-10073
(1,742 pictures - people, animals, goods, clutter, 89 of them with a billboard xml scale), 102 talk portraits
(`TFAC00I0.RCI_1001xxxx`), 65 wearables (1040/1041/1045 by material), the climates' 10030/10070-10073, and 342 named
pictures (banners, tapestries, screens, tents, chimneys, the palette swatch `palette_001_24`). 225 prefabs (ids 45000-45224,
two with child nodes) over 30 meshes and 308 materials; 30 CustomRuntimeMaterials json (the chimneys' and columns' climate
pictures); 30 `.imported` sidecars; a 11 KB assembly built from two C# files (DETCustomRuntimeMaterialsMod,
DETCustomRegionMaterials).

## The subset rule (the owner, DIRECTIVE 16c: "DET on the web = the referenced subset, full bundle in the Rust build")

The web build carries, under `Textures/`, every Albedo and Mask picture of the billboard archives **10009-10026** - the
archives the vendored location overhauls lay flats of (`tools/detExtract.mjs REFERENCED_ARCHIVES`, computed from the
vendored packs over the player's BLOCKS.BSA: 10009-10012, 10015-10019, 10022-10026 by Orsinium and Llugwych; the whole
range is shipped) - and the four pictures the three shipped models wear: **1,168 pictures, 1,848,699 bytes of PNG** (1,091
indexed, 77 RGBA). The other **1,167** (portraits, wearables, the climates, the billboards no vendored block lays, and
seven `_Emission` maps the port has no reader for) are listed in `det.index.json` as "not shipped on web", each with why.

The desktop (Rust) build reads the whole bundle: `daggerfall expanded textures.dfmod` beside this README is the mods
tree's own shipped `.dfmod` (`crates/tuo-dfmod`, the policy entry in `vendor/tuo-mod-policy.json`: textures, xml and cif
taken, the two behaviours not), so every one of the 2,336 pictures answers there - the RGBA picture tier
(`crates/tuo-render/src/atlas_rgba.rs`) draws them and the vendored models' own pictures on pages of their own.

## What is here, and what deliberately is NOT

Everything under this folder but this README and the bundle is written by `tools/detExtract.mjs` from the bundle alone
(`test/tooling/nx5_det.test.js`: run twice the tool writes the same bytes, and they are these). Nothing in the bundle is
run: the assembly is not carried, its sources are not in the bundle, and the behaviours are recorded below.

- `det.dfmod.json` - the bundle's own manifest, byte for byte.
- `Textures/<name>.png` - the subset, re-encoded from the bundle's Texture2D objects (mip 0) as indexed PNG where the
  picture fits one, RGBA PNG otherwise; `Textures/textures.json` (import settings); `Textures/billboards.json` (every
  billboard xml's scale, as numbers - all 89 fall on shipped names).
- `det.index.json` - the texture door's index for the shipped mod (`Mods[0].index`, the shape
  `dfmodTextures.js buildDfmodIndex` writes for an attached bundle: the shipped names with their sizes and their xml), its
  `aliases`, what is referenced and by whom, what is shipped (count, bytes, per archive) and what is not (each name, why).
  `src/systems/detPack.js` registers it beside Vanilla Enhanced in the texture-mod door; a picture is fetched the first
  time it is drawn, never at boot.
- `Models/` in the RMB Resource Pack tool's shapes (`vendor/rmb-resource-pack/README.md`): `index.json` - the vendored
  prefab door's index (`world/vendoredPrefabs.js`, NX4) for the three laid ids, the other 222 listed as not shipped;
  `prefabs.json` (all 225, as trees); `meshes.json` + `meshes/<sha>.bin` (the two meshes the three ids wear: `model42548-node`
  and `model42500-node.001`, 16 vertices each - a banner's and a tapestry's quads); `materials.json` (all 308);
  `runtime-materials.json` (the 30 climate json, the sidecars). The three models draw through `world/detVendor.js`.
- `det.files.json` - the listing `test/tooling/doctrine.test.js` holds `Textures/` to.

## Three names put right, and the old archive numbers

The bundle names two pictures with their extension (`10023_2-0.png`, `10023_3-0.png` - DFU's own asset lookup, by the file
name without its extension, would miss them) and one as a copy (`10009_31-0 - Copy`, beside `10009_31-0`). The tool drops
the `.png` and the copy, and records both in `det.index.json` (`quirks`).

Beautiful Cities and Beautiful Villages name a few records by DET's numbers before 1.3.0 (`world/detStandIns.js
DET_OLD_ARCHIVES`: 1010 for 10010, 1021 for 10021, 1025 for 10025). Every shipped record of those three archives is
registered under the old number too (581 aliases), so those placements draw DET's own picture; the tool checks that every
record the port's stand-ins answer under the old numbers is a picture 1.3.0 carries.

## The two behaviours, as data

- **DETCustomRuntimeMaterialsMod** - reads each prefab's CustomRuntimeMaterials json (a model id to the classic
  archive/record each climate wears by default and in winter) and swaps the materials at load. The json is
  `Models/runtime-materials.json`; 21 of the 30 files carry a trailing comma or a number with a leading zero
  (`"record": 09`), which DFU's FullSerializer reads and strict JSON does not - the tool reads them with the same
  tolerance and names them (`lenient`). The three shipped ids carry no climate json.
- **DETCustomRegionMaterials** - region-keyed material swaps (the banners of Orsinium and Ykalon are their own pictures
  here, `banner_11`, `banner_48`, `banner_53`). Nothing of it is needed for the three ids; the rest waits with the other
  222 prefabs.
