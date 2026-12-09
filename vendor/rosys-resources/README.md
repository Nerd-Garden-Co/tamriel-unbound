**DIEP - Rosy's Resources 1.1** for Daggerfall Unity, by **RosyTheRascal, PRAEst76, BenGamey974 & AlexanderSig** (shipped archive `Rosy's Resources-Windows-1053-1-1-2026-06-21T15-00Z`, Nexus mod 1053; GUID `220ac6d7-75ed-430a-9676-3425facdc17a`). The mod's own description: "Provides custom resources for the DIEP".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): permission is granted for every mod of E:\Mods2.** RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

WHAT IT IS. The furniture and props the DIEP mods (Rosy's Residences, Families of Daggerfall) lay in Daggerfall's homes: 71 prefabs, each one node with a mesh, a renderer and (mostly) a mesh collider - 18 of them Daggerfall's three beds re-meshed in six cloths (blue, brown, green, orange, purple, yellow: TEXTURE.090 records 5-7 recoloured, the suffix of each material names the cloth), 53 the pack's own pieces (meshes `69420`..`69473`, some re-exports of classic models named `model<id>-node`). The port draws them through the vendored-prefab door (`src/world/vendoredPrefabs.js`, Rust `crates/tuo-world/src/standins/vendored.rs`): the mesh at the root's scale, each submesh on its slot's picture. WHAT EACH PIECE IS FOR is not in the archive and is not invented: the palette names what a piece is made of and how big it is; the beds and the two cell doors are named from the assembly's own activation table.

THE ASSEMBLY (`DIEP - Rosy's Resources.dll`, read never run; its IL under `il/`) does three things, restated in `src/world/rosysResources.js`: (1) CustomBedActivator registers a rest activation at 3.2 m on the beds 41000-41002 and 42069-42086 (SleepActivator: the game's own rest window, refused with the game's own words when enemies are near, the player swims or rest is prevented), an organ activation on classic model 41120 (OrganActivator: "You play a tune." and the clip `Organ.ogg` at half the sound volume), and two cell-door activations - 69471 steps the player to the nearest TEXTURE.199 record 13 marker, 69472 to the nearest record 14; (2) FlowerDeActivator hides eight DET pieces (45084, 45116, 45117, 45086, 45120, 45122, 45076, 45077) while the player is inside a building and nudges the chimneys (41116, 41117) up - a host fix for the Unity scene, recorded, not ported.

THE SLOT LAW. A material named for a classic record outright (`TEXTURE.090_5`, `TEXTURE.000_78`) resolves to that record and the player's own art draws it - the pack's copy of the picture rides along as data and never draws; a material named with a suffix (`TEXTURE.090_5-1B`, the blue cloth; `TEXTURE.000_78A`, a colour-only variant) is the pack's own picture where it has one, else the record it varies. 218 renderer slots: 111 wear a pack picture, 107 a classic record, 0 nothing. The pictures named as classic records (none) are carried but never draw for the same reason.

Read out of the shipped bundle with the client's own `src/formats/unity/unityBundle.js` by `tools/rosysResourcesExtract.mjs`; every picture is written as an indexed PNG where it fits one and RGBA where it does not, read back and compared with the texel before it is written, so nothing is resampled or repainted. The organ clip is the bundle's FSB5 Vorbis packets remuxed into Ogg untouched (Organ: setup header `a68da568`). Re-run the tool without `--write` to prove the tree carries every file byte for byte.

- bundle sha256 `f8baafa0814778ac1e1213eac83e950874661a004802e0bbd3cb97850c32cb4d` (7052397 bytes)
- 71 meshes, 3175 vertices, 2138 triangles; 79 materials; 147 pictures (70 indexed PNG); 6 billboard xml (`Textures/billboards.json`)

What is NOT here: the two C# sources the manifest names (`CustomBedActivator.cs`, `FlowerDeActivator.cs`) are not in the bundle - only the assembly, dumped as IL; the `.asset` import sidecars and the `.dae`/`.fbx` sources Unity compiled into the meshes. Nothing here is run.

| file | bytes | sha256 (first 16) |
|---|---|---|
| `DIEP - Rosy's Resources.dll` | 16384 | `d855317fe28ca83c` |
| `Models/index.json` | 39678 | `c14f74f4383ed9b9` |
| `Models/materials.json` | 42132 | `6fff701a5cd6595f` |
| `Models/meshes.json` | 36918 | `d3466927e4ecf1d6` |
| `Models/meshes/23cb6611aa801229.bin` | 140 | `23cb6611aa801229` |
| `Models/meshes/26436c37ba29df90.bin` | 3080 | `26436c37ba29df90` |
| `Models/meshes/2b47a820f3929f1b.bin` | 140 | `2b47a820f3929f1b` |
| `Models/meshes/2ef803264320c172.bin` | 2040 | `2ef803264320c172` |
| `Models/meshes/31ab19d11cc12992.bin` | 140 | `31ab19d11cc12992` |
| `Models/meshes/3400f16bfb3a74a2.bin` | 140 | `3400f16bfb3a74a2` |
| `Models/meshes/39a17fc2405447a5.bin` | 140 | `39a17fc2405447a5` |
| `Models/meshes/3ff399be833542ed.bin` | 35880 | `3ff399be833542ed` |
| `Models/meshes/40e6960078e56fd7.bin` | 140 | `40e6960078e56fd7` |
| `Models/meshes/54d949e3a6a76113.bin` | 140 | `54d949e3a6a76113` |
| `Models/meshes/68564f82121231aa.bin` | 140 | `68564f82121231aa` |
| `Models/meshes/7bc9429e87656b1c.bin` | 840 | `7bc9429e87656b1c` |
| `Models/meshes/9e90624d06d46259.bin` | 140 | `9e90624d06d46259` |
| `Models/meshes/a501149f04329496.bin` | 3488 | `a501149f04329496` |
| `Models/meshes/b613a26c4b26372a.bin` | 140 | `b613a26c4b26372a` |
| `Models/meshes/cfdaf6e6a22f0d5b.bin` | 140 | `cfdaf6e6a22f0d5b` |
| `Models/meshes/d23c783a42a7867d.bin` | 140 | `d23c783a42a7867d` |
| `Models/meshes/e114d2606ea73002.bin` | 4480 | `e114d2606ea73002` |
| `Models/meshes/e2c48ad0efd323e5.bin` | 560 | `e2c48ad0efd323e5` |
| `Models/meshes/f084d66bbef2df8c.bin` | 140 | `f084d66bbef2df8c` |
| `Models/meshes/f191228f3b08f51a.bin` | 140 | `f191228f3b08f51a` |
| `Models/prefabs.json` | 78592 | `56df2ed65c1cfc7a` |
| `Models/runtime-materials.json` | 97 | `4339f552a5185d50` |
| `Sound/Organ.ogg` | 30633 | `79fd8b7a87ba0702` |
| `Sound/sounds.json` | 133 | `04f82a35c884a684` |
| `Textures/1- handpainted plain wood darker.png` | 192087 | `f4c4762933c0924b` |
| `Textures/1-handpainted plain wood texture.png` | 190722 | `e339cc2da34cf1ed` |
| `Textures/1210_24-0.png` | 1061 | `c4243174284e9437` |
| `Textures/13-0.png` | 766 | `d00ab38bd6bd0c24` |
| `Textures/5-0.png` | 3561 | `07f85d8e686b490c` |
| `Textures/5-1B.png` | 2765 | `89f8b5b91632c664` |
| `Textures/5-1Br.png` | 2729 | `1df252786dbe05b8` |
| `Textures/5-1G.png` | 3182 | `d813b3c9b1ac8396` |
| `Textures/5-1O.png` | 2518 | `d84d053146c62f9d` |
| `Textures/5-1P.png` | 2580 | `6d0ef0a700718dce` |
| `Textures/5-1Y.png` | 2606 | `63c7ae3a75d5c6b8` |
| `Textures/56790_1-0.png` | 305 | `3e2ed446c3fa6fe2` |
| `Textures/56790_10-0.png` | 259 | `7aad28b8aa470980` |
| `Textures/56790_11-0.png` | 467 | `767c63cf1a600f1a` |
| `Textures/56790_12-0.png` | 319 | `1d61bb7b1db57d50` |
| `Textures/56790_13-0.png` | 417 | `ca0b35b5e5571f64` |
| `Textures/56790_14-0.png` | 326 | `6d8cb30b297c73ac` |
| `Textures/56790_15-0.png` | 1575 | `540e824b2a16bd13` |
| `Textures/56790_16-0.png` | 589 | `432b12eee1b5fba8` |
| `Textures/56790_17-0.png` | 1040 | `7b65028c1931fac0` |
| `Textures/56790_18-0.png` | 294 | `d98e358b7ad9b740` |
| `Textures/56790_19-0.png` | 297 | `185170d90ed0420c` |
| `Textures/56790_2-0.png` | 562 | `15d8cec7dd9118b9` |
| `Textures/56790_20-0.png` | 267 | `5cf26effd660798b` |
| `Textures/56790_21-0.png` | 264 | `6024538c23b97d3a` |
| `Textures/56790_22-0.png` | 1070 | `ee325350727e5e7d` |
| `Textures/56790_23-0.png` | 1249 | `064cd6f2829c1d99` |
| `Textures/56790_24-0.png` | 890 | `bfab0a7ed2f6aea8` |
| `Textures/56790_25-0.png` | 296 | `7dfa26df4ea9d609` |
| `Textures/56790_26-0.png` | 1061 | `c4243174284e9437` |
| `Textures/56790_27-0.png` | 323 | `200be15e3cd86bb9` |
| `Textures/56790_27-1.png` | 576 | `98099f724beda2a0` |
| `Textures/56790_27-2.png` | 566 | `64636d0c0a6dfc06` |
| `Textures/56790_27-3.png` | 532 | `257028552a83e101` |
| `Textures/56790_28-0.png` | 1234 | `cdcbf4ebff6891af` |
| `Textures/56790_28-1.png` | 1174 | `8a791b0515957a0b` |
| `Textures/56790_28-2.png` | 1190 | `9649a502222236dd` |
| `Textures/56790_28-3.png` | 1217 | `a924ae645907291f` |
| `Textures/56790_3-0.png` | 383 | `476ba468f9d40601` |
| `Textures/56790_4-0.png` | 1195 | `61a5317d9840c10a` |
| `Textures/56790_5-0.png` | 500 | `df5b6afde25d8432` |
| `Textures/56790_6-0.png` | 221 | `a8f0f21720a31db5` |
| `Textures/56790_7-0.png` | 406 | `4515437f420efee1` |
| `Textures/56790_8-0.png` | 348 | `0004788360582d65` |
| `Textures/56790_9-0.png` | 506 | `8c543f07ba5ba847` |
| `Textures/6-0.png` | 1490 | `c1f53f590fdae158` |
| `Textures/6-1B.png` | 1083 | `ecbb4bfc2ebd87d5` |
| `Textures/6-1Br.png` | 1518 | `5c11e9c8dfcff27d` |
| `Textures/6-1G.png` | 1271 | `b6814a3f48e4ea1f` |
| `Textures/6-1O.png` | 746 | `76ce4dd1ca68980c` |
| `Textures/6-1P.png` | 1039 | `5eccc45d04d3a897` |
| `Textures/6-1Y.png` | 1447 | `c1f40dfa0820a396` |
| `Textures/69420.png` | 93819 | `ac76bf3753c3f0d6` |
| `Textures/69421.png` | 82194 | `5d465028adc92375` |
| `Textures/69422.png` | 85886 | `cfaa1a48b954986a` |
| `Textures/69423.png` | 67068 | `766413b6c7193678` |
| `Textures/69424.png` | 98270 | `5280ef061cb985e0` |
| `Textures/69425.png` | 69617 | `819d1595fec00eaa` |
| `Textures/69426.png` | 73731 | `0daedab67e75800e` |
| `Textures/69427.png` | 161593 | `22f164a40e5ce1d1` |
| `Textures/69428.png` | 81485 | `c6457095bd977f86` |
| `Textures/69429.png` | 89232 | `150ef071e96ea0ad` |
| `Textures/69430.png` | 140398 | `508b19c0fb259adf` |
| `Textures/69431.png` | 116827 | `7ac18c514aa0e92c` |
| `Textures/69432.png` | 157080 | `2c5f411f060c0e29` |
| `Textures/69433.png` | 107816 | `caaae327abb6e475` |
| `Textures/69434.png` | 99543 | `c9b7d7612cf19670` |
| `Textures/69435.png` | 85691 | `41f6e2ab57df85c0` |
| `Textures/69436.png` | 133650 | `6d097ecc309105a3` |
| `Textures/69437.png` | 127788 | `be5f24a405e5f278` |
| `Textures/69438.png` | 133586 | `3752b62d626d487d` |
| `Textures/69439.png` | 139286 | `65499a00ee1267f2` |
| `Textures/69440.png` | 126675 | `0ce32ab40e09288f` |
| `Textures/69441.png` | 107331 | `ee8cc9ff94fed040` |
| `Textures/69442.png` | 187746 | `0eb90194972f3ab3` |
| `Textures/69443.png` | 77947 | `b706af2e644f2c5c` |
| `Textures/69444.png` | 137634 | `d639fd0c4d090fcd` |
| `Textures/69445.png` | 91111 | `1569e2784d9b9d39` |
| `Textures/69446.png` | 158601 | `1a21361f301e4f8a` |
| `Textures/69447.png` | 91006 | `a68991c633a8bb0f` |
| `Textures/69448.png` | 100823 | `2f8612b6009af6c4` |
| `Textures/69449.png` | 98350 | `64deb938cb05bfbd` |
| `Textures/69450.png` | 136045 | `de425c599925d18e` |
| `Textures/69451.png` | 142105 | `de6ccb75ab031110` |
| `Textures/69452.png` | 99022 | `2253c5aa7788f54e` |
| `Textures/69453.png` | 98164 | `ff07d4a25027f755` |
| `Textures/69454.png` | 97484 | `38da33ff1a8a6596` |
| `Textures/69455.png` | 149848 | `af5dc944d935679c` |
| `Textures/69456.png` | 158312 | `e2307354e3ec7e8c` |
| `Textures/69457.png` | 102015 | `ac6bca11a16afbf9` |
| `Textures/69458.png` | 150596 | `ec30c6b68433a508` |
| `Textures/69459.png` | 98502 | `db2105680dbe67be` |
| `Textures/69460.png` | 144239 | `0861e58d34d78739` |
| `Textures/69461.png` | 86157 | `fe270fafdfec620c` |
| `Textures/69462.png` | 144260 | `f78c33a38a943253` |
| `Textures/69463.png` | 219156 | `b4db147734c3db4f` |
| `Textures/69464.png` | 165496 | `f50e37ee146221a0` |
| `Textures/69465.png` | 6455 | `8b97742f24e8df6f` |
| `Textures/69467.png` | 2094 | `8bfdeda3b0c24631` |
| `Textures/69468.png` | 2106 | `24627e9e6871043c` |
| `Textures/69469.png` | 1740 | `5733ea12de4e095f` |
| `Textures/69471.png` | 4406 | `4d1237d37ba907a0` |
| `Textures/69472.png` | 4383 | `a05768883b3ffb21` |
| `Textures/69473.png` | 1923 | `c3c2cdde6324d860` |
| `Textures/7-0.png` | 702 | `4e51b2e6597e8b5a` |
| `Textures/7-1B.png` | 300 | `bae455cb6ccd78f6` |
| `Textures/7-1Br.png` | 649 | `7e06fcf9b4001d92` |
| `Textures/7-1G.png` | 634 | `3934be85e7a06a1f` |
| `Textures/7-1O.png` | 524 | `967bf284965ae9e5` |
| `Textures/7-1P.png` | 600 | `4d3352b3ae453ea0` |
| `Textures/7-1Y.png` | 720 | `e4497ee1c2978c85` |
| `Textures/AltmerFemale0.png` | 4042 | `1379ed0433a188ab` |
| `Textures/AltmerMale0.png` | 2860 | `df577cc25e3ab41d` |
| `Textures/AltmerMale1.png` | 3623 | `86f2fdfa103f7a92` |
| `Textures/BosmerFemale0.png` | 3990 | `468333f2589f0bea` |
| `Textures/BosmerMale0.png` | 3080 | `d1fb168dff4a50dd` |
| `Textures/BosmerMale1.png` | 3486 | `bf4beaf259301529` |
| `Textures/DunmerFemale0.png` | 3690 | `14e0efd6a3992e6b` |
| `Textures/DunmerMale0.png` | 2277 | `275eea6b060b351b` |
| `Textures/DunmerMale1.png` | 2540 | `9741951c37d527e2` |
| `Textures/DunmerMale2.png` | 2597 | `557aa2df428a39c9` |
| `Textures/DunmerMale3.png` | 3275 | `e2aaee66a2363986` |
| `Textures/GreyHeaderButtons.png` | 1145 | `4f30b964d3a5c6b2` |
| `Textures/Khajiit.png` | 3147 | `82293967f4a0a3cd` |
| `Textures/LeftGrey.png` | 369 | `0a00060276d05a12` |
| `Textures/LeftYellow.png` | 413 | `f41e9fa09df3b8f6` |
| `Textures/TEXTURE.000_77.png` | 97 | `124be4a1d56c2d6a` |
| `Textures/TEXTURE.000_78.png` | 97 | `0d93ff9079f0de80` |
| `Textures/TEXTURE.000_79.png` | 97 | `3edb062cbb4f8aed` |
| `Textures/TEXTURE.000_81.png` | 97 | `4dbb388db3e90e11` |
| `Textures/TEXTURE.000_82.png` | 97 | `2acb91c508c527ec` |
| `Textures/TEXTURE.000_83.png` | 97 | `889a794756d9ffb5` |
| `Textures/TEXTURE.067_0.png` | 1621 | `b419ab32887c3058` |
| `Textures/TEXTURE.067_15.png` | 713 | `a249938aee35a0e1` |
| `Textures/TEXTURE.090_5.png` | 3561 | `07f85d8e686b490c` |
| `Textures/TEXTURE.090_6.png` | 1490 | `c1f53f590fdae158` |
| `Textures/TEXTURE.090_7.png` | 726 | `4f4c5e0d9b11ccd4` |
| `Textures/TEXTURE.128_0.png` | 7525 | `01067bcb571c1970` |
| `Textures/TEXTURE.128_1.png` | 4453 | `be35d3b6123c4bf4` |
| `Textures/TEXTURE.138_1.png` | 9001 | `f5b4c7aa1f25a20a` |
| `Textures/TEXTURE.140_0.png` | 8910 | `d1abe4587e7c334b` |
| `Textures/TEXTURE.140_1.png` | 4295 | `18067d3aff016629` |
| `Textures/TEXTURE.142_1.png` | 7628 | `d3b2f4e1d9808849` |
| `Textures/frame-map-hd.png` | 286416 | `46d5c0635dc49787` |
| `Textures/frame-map.png` | 76462 | `d2b1bbcd455ddeaa` |
| `Textures/map-Iliac_bay-hd.png` | 299408 | `c4338f30fbd3ed39` |
| `Textures/map-Iliac_bay.png` | 50205 | `aa4df4d2a01145cb` |
| `billboards.json` | 325 | `b249f40e753b3c52` |
| `il/DIEP_Rosys_Resources.il.txt` | 60396 | `030d41068e9b0108` |
| `pack.json` | 2192 | `8b9f814fd2db1fd4` |
| `rosysresources - windows.dfmod.json` | 26090 | `10375d6e7afe55ab` |
| `rw-palette.json` | 112661 | `e4c18970dfaa6628` |
| `textures.json` | 17902 | `deb9bf2d6ba53fb8` |
