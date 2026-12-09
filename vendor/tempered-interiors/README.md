# Tempered Interiors 0.81 - DunnyOfPenwick (ported off the IL; its nineteen textures vendored as the bundle holds them)

**Tempered Interiors 0.81** for Daggerfall Unity 0.14.4, by **DunnyOfPenwick** (shipped archive
`Tempered-Interiors-392-0-81-1667669910.zip`, Nexus mod 392; the bundle `Mods/tempered-interiors.dfmod`, GUID
`a1ec918d-fad6-4050-99ec-d07043a0308a`; ContactInfo `http://dfworkshop.net`). The mod's own description (its manifest):
"Modifies building interiors to more closely match building quality." It names one optional peer dependency,
`dream - transparent windows` 0.5.2, which the port does not carry: the mod only asks whether DREAM - TEXTURES is
attached, to decide whether its own hi-res pictures are halved (`UsingHiResTextures`).

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

The bundle holds the manifest, the compiled script `Tempered-Interiors.dll` and nineteen Texture2D assets (DXT1 and
DXT5, no mip chain), Unity's import of the author's PNGs, named as the mod's `Textures` enum loads them. The bundle
carries no C# source (the manifest lists seven `.cs` files that were compiled into the DLL): the law is read off the
DLL's IL (`il/Tempered-Interiors.il.txt`, `tools/ilDump.py`), as every law port in the registry without source was.

`tools/temperedInteriorsExtract.mjs` reads the bundle with the tree's own UnityFS reader
(`src/formats/unity/unityBundle.js`) and writes each texel out as an indexed PNG where it fits a palette and RGBA where
it does not, read back and compared drawn pixel for drawn pixel before it is written - nothing resampled, recoloured or
redrawn; the file on disk is the bundle's picture as Unity decodes it. Run without `--write` the tool proves the tree
carries every file byte for byte. The DLL is here byte for byte for its IL and is never run.

| File | sha256 |
|---|---|
| the archive, `Tempered-Interiors-392-0-81-1667669910.zip` (45,225 bytes) | `f652f0c9e24aa858e04e9a5caf6e49773e5e8907d23295d9f8b9567f3d406678` |
| `Mods/tempered-interiors.dfmod` (52,305 bytes; a Unity AssetBundle, the archive's one file) | `931ab22cced65faa1cd4d9769c3f6f7de7ca22e2198b8fee68aa8af6e7db5046` |
| `Tempered-Interiors.dll` (31,744 bytes; here byte for byte, read never run) | `a0211e43d1d1ed62c3fecd7b26f25d7bcc5e08773b00b0074bed69f9d8a5dae5` |
| `Tempered-Interiors.dfmod.json` | the bundle's manifest text asset, verbatim |

| Texture | size | bundle format | bytes | PNG | sha256 (first 16) |
|---|---|---|---|---|---|
| `Textures/BedEndHi.png` | 64x16 | DXT1 | 560 | indexed | `de1b6022ab0729ed` |
| `Textures/BedEndLow.png` | 64x16 | DXT1 | 760 | indexed | `f8f50cfef192f3f7` |
| `Textures/BedSideHi.png` | 16x128 | DXT1 | 1396 | indexed | `f612ab91cf40cb3c` |
| `Textures/BedSideLow.png` | 16x128 | DXT1 | 1700 | indexed | `5958ef7a1be0b056` |
| `Textures/BedTopHi.png` | 64x128 | DXT1 | 3544 | indexed | `0a7c0ebdbb5f1578` |
| `Textures/BedTopLow.png` | 64x128 | DXT1 | 4520 | RGBA | `1fd87f810df530a0` |
| `Textures/CarpetEdgeLow1.png` | 16x32 | DXT1 | 705 | indexed | `f63951e48e3c0dc0` |
| `Textures/CarpetEdgeLow2.png` | 16x32 | DXT1 | 703 | indexed | `857fbf6633db5648` |
| `Textures/CarpetLow.png` | 64x64 | DXT1 | 4831 | RGBA | `5292d1e4d34ea39a` |
| `Textures/Chain.png` | 8x8 | DXT5 | 234 | RGBA | `fd70ec370dcaf6d6` |
| `Textures/Cord.png` | 32x4 | DXT5 | 162 | RGBA | `05e398983f0f5c65` |
| `Textures/DoorHi.png` | 128x256 | DXT1 | 26841 | RGBA | `5634230e02765023` |
| `Textures/FoodBit.png` | 16x16 | DXT5 | 446 | RGBA | `0f7321cf9e014edf` |
| `Textures/Stain.png` | 32x32 | DXT5 | 688 | RGBA | `5ca832a7fc52a01a` |
| `Textures/TapestryLow.png` | 64x64 | DXT1 | 4891 | RGBA | `f041f88f66d6b30a` |
| `Textures/WardrobeFrontEdgeHi.png` | 64x8 | DXT1 | 471 | indexed | `94534a86e41339fe` |
| `Textures/WardrobeFrontHi.png` | 64x64 | DXT1 | 3529 | RGBA | `20b2467f07ce98c6` |
| `Textures/WardrobeSideEdgeHi.png` | 32x8 | DXT1 | 286 | indexed | `da9eb860a8086aa6` |
| `Textures/WardrobeSideHi.png` | 32x64 | DXT1 | 1873 | indexed | `da08d1e0007d9985` |

Total 57,931 bytes of PNG over the nineteen pictures. The mod's `Textures` enum orders them BedEndHi (0), BedEndLow,
BedSideHi, BedSideLow, BedTopHi, BedTopLow, WardrobeFrontHi, WardrobeFrontEdgeHi, WardrobeSideEdgeHi, WardrobeSideHi,
DoorHi, CarpetLow, CarpetEdgeLow1, CarpetEdgeLow2, TapestryLow, Cord, Chain, Stain, FoodBit (18); the port keys them by
that index (`src/systems/interior/tempered/textures.js`).

What is NOT here: nothing is left out of the bundle; nothing else was in the archive.

## The port

the design notes states the law as the IL has it. JS: `src/systems/interior/tempered/` (one
file per C# concern: textures, utility, models, doors, flats, lighting, filth, rats, staticBillboard, mod). Rust:
`crates/tuo-world/src/interior/tempered/` replaying the same pins (`crates/tuo-world/tests/tempered_pins.rs`). The
pack's switch, Features row and credit row come from `pack.json` (kind `data`, group `world`, on by default).
