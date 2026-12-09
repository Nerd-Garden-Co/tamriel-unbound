# Reanimated Animals 1.0 - DaveDraws (82 animation frames for TEXTURE.201, vendored as the author drew them)

**Reanimated Animals 1.0** for Daggerfall Unity, by **DaveDraws** (shipped archive
`Reanimated Animals (Windows)-804-1-0-1726508894.zip`, Nexus mod 804; the bundle `reanimated animals.dfmod`, GUID
`37221a97-06ef-4b39-8bd3-6c259959353f`). The mod's own description (its manifest): "Adds new animations for animal
sprites from the base game."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

The bundle holds the manifest and 82 Texture2D assets named `201_<record>-<frame>` (RGBA32, no mip chain), Unity's
import of the author's PNGs. `tools/reanimatedAnimalsExtract.mjs` reads the bundle with the tree's own UnityFS reader
(`src/formats/unity/unityBundle.js`) and writes each texel out as an indexed PNG (every one fits a palette), read back
and compared drawn pixel for drawn pixel before it is written - nothing resampled, recoloured or redrawn; the file on
disk is the author's picture. Run without `--write` the tool proves the tree carries the bundle byte for byte.

| File | sha256 |
|---|---|
| the bundle, `reanimated animals.dfmod` (153975 bytes) | `2573e7c6bfdd3584ebf261c6ebe8f308a6f17755de4b88d40242e8510e95d3bb` |
| `Reanimated Animals.dfmod.json` - the manifest, verbatim | `c58e0ead880cb3a5` |

The frames, 82 files, 70968 bytes on disk (`Textures/201_<record>-<frame>.png`):

| Record | Classic frames | The mod's frames | Size |
|---|---|---|---|
| 0 | 4 | 5 | 97x88 |
| 1 | 4 | 9 | 83x88 |
| 2 | 1 | 7 | 45x86 |
| 3 | 4 | 8 | 76x63 |
| 4 | 4 | 8 | 92x57 |
| 5 | 4 | 6 | 65x31 |
| 6 | 3 | 6 | 45x30 |
| 7 | 4 | 6 | 34x25 |
| 8 | 4 | 6 | 29x24 |
| 9 | 4 | 5 | 56x40 |
| 10 | 3 | 8 | 53x33 |
| 11 | 1 | 8 | 26x34 |

| File | Size | Bytes | Encoding | sha256 (first 16) |
|---|---|---|---|---|
| `Textures/201_0-0.png` | 97x88 | 1765 | indexed | `03af33d666384c7e` |
| `Textures/201_0-1.png` | 97x88 | 1793 | indexed | `126f80edc5a2476a` |
| `Textures/201_0-2.png` | 97x88 | 1810 | indexed | `be303561804090da` |
| `Textures/201_0-3.png` | 97x88 | 1684 | indexed | `b1a22c07da04cf0e` |
| `Textures/201_0-4.png` | 97x88 | 1673 | indexed | `c062a4894c4bb167` |
| `Textures/201_1-0.png` | 83x88 | 1734 | indexed | `cf43de21a718f63a` |
| `Textures/201_1-1.png` | 83x88 | 1752 | indexed | `a60ebae41fd251a4` |
| `Textures/201_1-2.png` | 83x88 | 1769 | indexed | `9ec58c600328f408` |
| `Textures/201_1-3.png` | 83x88 | 1641 | indexed | `aba25b61623ae0a8` |
| `Textures/201_1-4.png` | 83x88 | 1644 | indexed | `0ee5d337de917578` |
| `Textures/201_1-5.png` | 83x88 | 1634 | indexed | `2ffbac1407521083` |
| `Textures/201_1-6.png` | 83x88 | 1634 | indexed | `623582ee83341e08` |
| `Textures/201_1-7.png` | 83x88 | 1633 | indexed | `3250385037c33112` |
| `Textures/201_1-8.png` | 83x88 | 1635 | indexed | `119bf9c34d8cff23` |
| `Textures/201_2-0.png` | 45x86 | 969 | indexed | `ee51bb6f1e11ec33` |
| `Textures/201_2-1.png` | 45x86 | 972 | indexed | `dced59e8f4538533` |
| `Textures/201_2-2.png` | 45x86 | 979 | indexed | `d8cea9230476f060` |
| `Textures/201_2-3.png` | 45x86 | 968 | indexed | `1dc44c04eb6af88f` |
| `Textures/201_2-4.png` | 45x86 | 965 | indexed | `7eee8e383f7714da` |
| `Textures/201_2-5.png` | 45x86 | 957 | indexed | `6ced14f376c01dc3` |
| `Textures/201_2-6.png` | 45x86 | 963 | indexed | `7310c3533f545ff4` |
| `Textures/201_3-0.png` | 76x63 | 1058 | indexed | `94625f3e2078083d` |
| `Textures/201_3-1.png` | 76x63 | 1041 | indexed | `669d89e34393bf09` |
| `Textures/201_3-2.png` | 76x63 | 1083 | indexed | `006ba48d4047f296` |
| `Textures/201_3-3.png` | 76x63 | 1055 | indexed | `97820f2f778ddb93` |
| `Textures/201_3-4.png` | 76x63 | 1077 | indexed | `f32b67b2dff50874` |
| `Textures/201_3-5.png` | 76x63 | 1078 | indexed | `0a2b75be78637144` |
| `Textures/201_3-6.png` | 76x63 | 1067 | indexed | `ac7ac89ee812b2c9` |
| `Textures/201_3-7.png` | 76x63 | 1074 | indexed | `9c6b7a8ade3f99ed` |
| `Textures/201_4-0.png` | 92x57 | 1233 | indexed | `3d1262c47e7fa800` |
| `Textures/201_4-1.png` | 92x57 | 1257 | indexed | `402fc4910a710378` |
| `Textures/201_4-2.png` | 92x57 | 1275 | indexed | `b0ffeb5fe5c1bac5` |
| `Textures/201_4-3.png` | 92x57 | 1239 | indexed | `c7a393b690872f05` |
| `Textures/201_4-4.png` | 92x57 | 1187 | indexed | `8d8be7016ea8b6e6` |
| `Textures/201_4-5.png` | 92x57 | 1197 | indexed | `d3fb50146c4e1b53` |
| `Textures/201_4-6.png` | 92x57 | 1180 | indexed | `00f47b03488c642c` |
| `Textures/201_4-7.png` | 92x57 | 1216 | indexed | `38a711c1de13c743` |
| `Textures/201_5-0.png` | 65x31 | 620 | indexed | `9192ff614c0badf9` |
| `Textures/201_5-1.png` | 65x31 | 619 | indexed | `2e9bd4451d2083a8` |
| `Textures/201_5-2.png` | 65x31 | 616 | indexed | `153fb5bdcf69a38d` |
| `Textures/201_5-3.png` | 65x31 | 624 | indexed | `f3b275cd559d2f4f` |
| `Textures/201_5-4.png` | 65x31 | 611 | indexed | `fc7656bfb3e87efb` |
| `Textures/201_5-5.png` | 65x31 | 604 | indexed | `815bf2490f5cfcab` |
| `Textures/201_6-0.png` | 45x30 | 529 | indexed | `3567899251e1c321` |
| `Textures/201_6-1.png` | 45x30 | 527 | indexed | `85a8d2c507defe2c` |
| `Textures/201_6-2.png` | 45x30 | 525 | indexed | `2d4eae77775bcd39` |
| `Textures/201_6-3.png` | 45x30 | 531 | indexed | `0ed69ae5cfac3949` |
| `Textures/201_6-4.png` | 45x30 | 526 | indexed | `823249064f3f90b8` |
| `Textures/201_6-5.png` | 45x30 | 527 | indexed | `b09694fec0bbf142` |
| `Textures/201_7-0.png` | 34x25 | 364 | indexed | `2d98edb45f61edf7` |
| `Textures/201_7-1.png` | 34x25 | 355 | indexed | `41e510954797bd13` |
| `Textures/201_7-2.png` | 34x25 | 358 | indexed | `709156f24ba2ccf2` |
| `Textures/201_7-3.png` | 34x25 | 361 | indexed | `8624381bf81a6746` |
| `Textures/201_7-4.png` | 34x25 | 358 | indexed | `51458dd497552e2a` |
| `Textures/201_7-5.png` | 34x25 | 363 | indexed | `07476a0fafb85c71` |
| `Textures/201_8-0.png` | 29x24 | 311 | indexed | `c4f6688cabafaf38` |
| `Textures/201_8-1.png` | 29x24 | 312 | indexed | `8a54a195a3f27f81` |
| `Textures/201_8-2.png` | 29x24 | 315 | indexed | `9be363bbc2032f24` |
| `Textures/201_8-3.png` | 29x24 | 301 | indexed | `ee67976d58182587` |
| `Textures/201_8-4.png` | 29x24 | 299 | indexed | `c2f0705301875136` |
| `Textures/201_8-5.png` | 29x24 | 305 | indexed | `2f053e39381c9482` |
| `Textures/201_9-0.png` | 56x40 | 685 | indexed | `b5e764ecddfa9b06` |
| `Textures/201_9-1.png` | 56x40 | 667 | indexed | `7687ae4fd18f44fc` |
| `Textures/201_9-2.png` | 56x40 | 671 | indexed | `2df4937e5394d695` |
| `Textures/201_9-3.png` | 56x40 | 665 | indexed | `fb14f40c76a22ebe` |
| `Textures/201_9-4.png` | 56x40 | 654 | indexed | `5c8a8f5522c1dd92` |
| `Textures/201_10-0.png` | 53x33 | 600 | indexed | `2a5a6926d8b0af17` |
| `Textures/201_10-1.png` | 53x33 | 620 | indexed | `69028e3c2114eb7e` |
| `Textures/201_10-2.png` | 53x33 | 576 | indexed | `779e49b1aed5026a` |
| `Textures/201_10-3.png` | 53x33 | 585 | indexed | `4de46565fd42fd16` |
| `Textures/201_10-4.png` | 53x33 | 579 | indexed | `a23c093c42a05e64` |
| `Textures/201_10-5.png` | 53x33 | 600 | indexed | `406d0cc02dccfa09` |
| `Textures/201_10-6.png` | 53x33 | 590 | indexed | `54ba1cbde2104931` |
| `Textures/201_10-7.png` | 53x33 | 600 | indexed | `2a5a6926d8b0af17` |
| `Textures/201_11-0.png` | 26x34 | 401 | indexed | `ebd24989cd646219` |
| `Textures/201_11-1.png` | 26x34 | 390 | indexed | `b468c1b77666e962` |
| `Textures/201_11-2.png` | 26x34 | 384 | indexed | `c20b477636f75aae` |
| `Textures/201_11-3.png` | 26x34 | 388 | indexed | `8f3c7688cec6a400` |
| `Textures/201_11-4.png` | 26x34 | 387 | indexed | `51052fb288152e86` |
| `Textures/201_11-5.png` | 26x34 | 385 | indexed | `21364e659e49753d` |
| `Textures/201_11-6.png` | 26x34 | 393 | indexed | `c57fa260a50e28b2` |
| `Textures/201_11-7.png` | 26x34 | 396 | indexed | `1468491eed8f0733` |

## How it is read

The pack's `Textures/` folder is the loose-texture door's (`src/systems/packTextures.js` over `packDoors.js`
`packTextureEntries`; Rust `crates/tuo-dfmod/src/pack_doors.rs` `texture_files` + `crates/tuo-assets/src/
pack_textures.rs`): each file is TryImportTexture's `<archive>_<record>-<frame>` and replaces that frame of the
classic record behind the pack's own switch (Settings, Mods: Reanimated Animals). The frame count follows DFU's
`SetBillboardImportedTextures`: a record whose frame 0 is replaced animates with as many frames as the replacement
carries (`src/systems/importedFrames.js`; Rust `TextureTiers::imported_frame_count`), so the classic four-frame
horse runs in five and the one-frame cat (record 2) in seven. Online the pictures are the player's own (cosmetic).

What is NOT here: nothing was left out - the bundle carries no code, settings or other asset.
