# RMB Resource Pack 0.3.0 - asset creators, maintained by carademono (the pack as data; its meshes, materials and pictures vendored, its three behaviours written down)

**RMB Resource Pack 0.3.0** for Daggerfall Unity 1.1.1 ([Nexus mod 528](https://www.nexusmods.com/daggerfallunity/mods/528)),
ModAuthor "Asset creators (maintained by carademono)", ContactInfo "Lysandus' Tomb Discord server", GUID
`24b43287-5e37-450f-954a-a1e3bbb3bf9e`, one optional dependency (climates & calories). The mod's own description: "The RMB
Resource Pack is an organized collection of new assets for RMB modders".

The owner handed the archive over on 2026-11-26 with the other Nexus mods of DIRECTIVE 16 ("On drive E you have several
nexus mods to implement into the game ... Ensure all location asset replacements are done 100% and cleanly").

**Permission: Nerd-Garden-Co confirmed 2026-11-26: full permission from the owner of all mods listed.** The archive carries
no readme and no permissions block; what it says of itself is the manifest's author and contact line above, carried as
the credit. Credits ride into the game's credits ledger (NX7).

| file | sha256 (first 16) |
|---|---|
| the archive, `RMB Resource Pack-528-0-3-0-1748623760.7z` (8,285,665 bytes) | `3475aba309615f6a` |
| `Mods/rmb resource pack.dfmod` (a Unity 2019.4.40f1 AssetBundle, the archive's one file, 21,567,702 bytes) | `eb1be7a55bb45c9a` |

## What the mod is

1131 prefabs, each a model id DFU's MeshReplacement stands in place of the ARCH3D record of that id when a block lays it:
hills (891 - stone, dirt and grass, each sculpt at three sizes: 52xxx), rocks (125), buildings (28), market stalls and goods
(26), docks and ports (22), bridges (10), structures (10), crops (4) and two particle effects (53xxx; a few 41xxx and 74xxx
replace classic ids). 511 meshes, 155 materials, 281 textures, 1028 CustomRuntimeMaterials json (a model id, or one mesh
name, to the classic archive and record each climate wears by default and in winter), `bak-region.json` (four regions'
own), 1032 `.imported` sidecars (the components DFU adds at load), 61 billboard xml, `pattern.csv`, `modsettings.json`
(one slider, CropDensity 1-10) and a 15 KB assembly built from three C# files.

## What is here, and what deliberately is NOT

Everything under this folder but this README is written by `tools/rmbResourcePackExtract.mjs` from the bundle alone
(`test/tooling/nx3_rmb_resource_pack.test.js`: run twice the tool writes the same bytes, and they are these). Nothing in
the bundle is run: the assembly is not carried, its sources are not in the bundle, and the behaviours are recorded below.

- `rmb-resource-pack.dfmod.json`, `modsettings.json` - the bundle's own TextAssets, byte for byte.
- `Models/prefabs.json` - every prefab as the tree Come Sail Away's reader walks (`vendor/come-sail-away/Models/`), one
  node each: its root position, rotation and scale, and its components (MeshFilter, MeshRenderer, MeshCollider, DFU's
  RuntimeMaterials on 70, a ParticleSystem on two), shared by content. The root's scale is what DFU keeps and multiplies
  the block's placement into (MeshReplacement.ImportCustomGameobject; the port's `townStandIns.js` reads the same); 337
  roots are turned (a Blender-import quarter turn about X on most) and some sit off their origin - recorded as they are,
  the door (NX4) applies the law.
- `Models/meshes.json` + `Models/meshes/<sha256 first 16>.bin` - every Mesh (511): position, normal and uv0 as f32
  (a half-float normal widened, its padding dropped), the 16-bit index buffer and its submeshes, each in a binary named by
  its content - 485 files, a mesh the bundle holds twice is one file, and a page fetches only the files the laid models
  name. 1,001,531 vertices, 412,029 triangles, 34.2 MB in all; the 97 meshes the 104 laid ids need are 3.4 MB. Tangents,
  uv1 and vertex colours are listed as `notWritten`.
- `Models/materials.json` - every Material (155): shader (Standard, Daggerfall/Default, Particles/Standard Surface),
  keywords, the pictures it names with their scale and offset, floats and colours. 121 name no picture: they are the
  editor's placeholders for slots RuntimeMaterials or the climate json fill at load.
- `Models/runtime-materials.json` - the climate json by model id (and `Rock_Round_crk_m_2C_01` by mesh name), each
  climate name to its `default` and `winter` lists of `[archive, record, frame]`; `regions` (`bak-region.json`:
  Satakalaam, Wrothgarian Mountains, Glenpoint, Glenumbra Moors); `imported` (each sidecar's components, by id);
  `classicNamed` (below); `foreignArchives`; and `climateMap` - what each of the json's eleven climate names is in the
  port's own terms: MapsFile's Climates value, its climate base and its nature set (`mountainHammerfell` is the mod's own:
  the Mountain climate inside the eight Hammerfell regions its assembly names). The port's climate law
  (`crates/tuo-world/src/climate.rs`, `src/world/climateSwaps.js`) is NOT changed by this folder: the swaps are data for
  NX4's door to map onto it.
- `Models/index.json` - id -> mesh -> material -> pictures: for every prefab its folder in the pack (`Hills/Stone`,
  `Rocks`, `Market` ...), kind (mesh, particles, empty), mesh key and submesh count, root transform, each renderer slot's
  material, the pack picture it names, the RuntimeMaterials classic slot, and how it resolves (`pack`, `classic`,
  `climate`, `foreign`, `none`), its colliders, whether the climate json speaks for it, the sidecar components, and
  `standIn` - whether `townStandIns.js` RMBRP_* (and the Rust twin, `standins::{hills,rocks,stalls,...}`) already draws
  it. `needed` lists the 104 model ids the location overhauls of DIRECTIVE 16 lay; `standIns` the 23 of them the port
  stands in today (NX4 decides their retirement). Every needed id resolves; two rocks (53029, 53030) have a second slot
  whose only picture is archive 2006 - see below.
- `Textures/<name>.png` (278), `Textures/textures.json` (import settings), `Textures/billboards.json` (the xml scales) -
  the pack's own pictures: its archives 540 (17), 1200 (150), 1210 (22), 1220 (3), 1230 (34), 1400-1401 (4) and 48 named
  sheets (cloth, metal, wood, ground by climate, four domes, smoke), re-encoded from the bundle's Texture2D objects (RGBA32
  214, BC7 55, RGB24 10, DXT1 1, DXT5 1 - mip 0) as indexed PNG where the picture fits one (202) and RGBA PNG otherwise
  (76). 1.0 MB in all. `rmb-resource-pack.files.json` is the listing `test/tooling/doctrine.test.js` holds this folder to.
- **Three pictures are NOT carried**: `50_7-0`, `67_10-0` and `218_5-0` are named as classic records, which by DFU's own
  texture-replacement law makes them those records. Measured against the player's TEXTURE files, `50_7-0` (32x32) and
  `67_10-0` (64x8) are the records texel for texel; `218_5-0` (23x39) is record 5 of TEXTURE.218 touched up (62% of its
  texels within 6/765 of the record's). A render of game data is game data (Port-Doctrine): the slot each stands in
  resolves to the classic record (`classicNamed`), which the port draws from the player's own file.
- **Not in any mod here**: the climate json names archive 2006 (3290 entries - the rocks' per-climate sheets, whose
  materials in the bundle hold no picture) and 1300 (9); neither is classic nor among this pack's pictures, nor shipped
  by DET or any other mod of the set (Vanilla Enhanced names `RMBRP/Rocks/2006_*.mat` materials, with no picture
  either). In DFU those swaps fail quietly and the slot keeps its editor material; here they are `foreign` in the index.

## The three C# files, as data

The bundle lists `Scripts/RMBRocksMaterials.cs`, `Scripts/RMBCropBillboardBatch.cs` and
`Scripts/DisableOutsideWinterMod.cs` and ships only their compiled assembly, which is not carried and not run. From the
assembly's own strings and the sidecars that attach the classes:

- **RMBRocksMaterials** - attached by 1027 `.imported` sidecars (every hill and rock): reads the model id off the node's
  name (`DaggerfallMesh [ID=(\d+)]`), loads `<id>.json` from CustomRuntimeMaterials, and sets each renderer slot to the
  classic material the current climate and season name (`defaultMaterials` / `winterMaterials`; the eight Hammerfell
  regions select `mountainHammerfell` under the Mountain climate). Here: `Models/runtime-materials.json`.
- **RMBCropBillboardBatch** - attached by four sidecars (53211-53214, the crop fields, each an empty prefab) with
  `textureArchive 301`, `initialTextureRecord 0`, `gridDensity 0.25`, `noiseAmount 0.5`, `rangeX/Y 85`,
  `overlapCheckRadius 1.0`: batches crop billboards of TEXTURE.301 over the field at the CropDensity setting. The port
  already draws crops over these ids (TOWN_CROP_FIELDS, `townStandIns.js`); the sidecar's numbers are in `imported`.
- **DisableOutsideWinterMod** - attached by one sidecar (52991, the second particle prefab): switches the node off while
  a "winter outside" state holds. No such mod is in this set; the sidecar is recorded and nothing is done.
