**Free Rein 1.4** for Daggerfall Unity, by **RedRoryOTheGlen** (shipped archive `Free Rein 854 1.4 2026-09-12T00-24Z rxSSknzmq.zip`, Nexus mod 854; GUID `c01eeb80-b41f-477b-a5ba-e0bfbc68637f`). The mod's own description: "Makes horse-riding more like the modern TES games".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): permission is granted for every mod of E:\Mods2.** RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

The 62 clips the manifest lists as 49 WAV + 13 OGG are ALL Vorbis inside the bundle (Unity imported every one as Vorbis FSB5), so each goes out as an Ogg file under `Sound/` with its packets untouched - the container rebuilt by `tools/lib/fsb5Vorbis.mjs` around the Vorbis setup header the bank names (vendor/vorbis-fsb-setups/; M2-8b added the eight these clips name, from vgmstream's table). `Sound/sounds.json` lists each clip's channels, rate, sample count and setup. The riding law is `src/systems/freeRein/` (M2-8b) off the IL under `il/`; the clips are named by the law's audio table and played by the host.

Read out of the shipped bundle with the client's own `src/formats/unity/unityBundle.js` by `tools/m2FlatPacksExtract.mjs`; every picture is written as an indexed PNG where it fits one and RGBA where it does not, read back and compared with the texel before it is written, so nothing is resampled or repainted. Re-run the tool without `--write` to prove the tree carries every file byte for byte.

- archive sha256 `df58b5df9a2974b6bd0f0c520d73d69b71fc15d31db4078e5e29059f90a1b328`
- bundle sha256 `7a70ba76d71c723f8a7edecb9af0867e8d7fbf78ec34b339d7278784571a2d25`

What is NOT here: Nothing of the shipped bundle is left out. The assembly is read (its IL is under `il/`), never run.

| file | size | bytes | how | sha256 (first 16) |
|---|---|---|---|---|
| `Textures/112389_0-0.png` | 64x64 | 301 | indexed PNG | `94295092e70d689b` |
| `Textures/112389_0-1.png` | 64x64 | 300 | indexed PNG | `e2b3cd3ea6739d11` |
| `Textures/112389_0-2.png` | 64x64 | 303 | indexed PNG | `94f2c59391b291c7` |
| `Textures/112389_0-3.png` | 64x64 | 332 | indexed PNG | `cca5c5026c5d9565` |
| `Textures/112389_0-4.png` | 64x64 | 289 | indexed PNG | `18f6637766028d84` |
| `Textures/112389_0-5.png` | 64x64 | 307 | indexed PNG | `33c876544e51cd3b` |
| `Textures/112389_1-0.png` | 128x128 | 193 | indexed PNG | `0fa9c6d617582623` |
| `Textures/112389_1-1.png` | 128x128 | 253 | indexed PNG | `7f26c642f48ca620` |
| `Textures/112389_1-10.png` | 128x128 | 244 | indexed PNG | `dd420935906e7f1c` |
| `Textures/112389_1-11.png` | 128x128 | 256 | indexed PNG | `94b0aaa2732cabbe` |
| `Textures/112389_1-12.png` | 128x128 | 200 | indexed PNG | `608dba5a666bfc7e` |
| `Textures/112389_1-13.png` | 128x128 | 259 | indexed PNG | `618737db7de05d38` |
| `Textures/112389_1-14.png` | 128x128 | 244 | indexed PNG | `232563c8c7ba1d90` |
| `Textures/112389_1-15.png` | 128x128 | 194 | indexed PNG | `7d297cc54f6d70ad` |
| `Textures/112389_1-16.png` | 128x128 | 243 | indexed PNG | `a351f3256d54f7ee` |
| `Textures/112389_1-17.png` | 128x128 | 261 | indexed PNG | `d0902c6ae8154d88` |
| `Textures/112389_1-18.png` | 128x128 | 197 | indexed PNG | `068c06fd85cdc5ee` |
| `Textures/112389_1-19.png` | 128x128 | 253 | indexed PNG | `8aabdda1ef7266d4` |
| `Textures/112389_1-2.png` | 128x128 | 240 | indexed PNG | `809860d6dd305220` |
| `Textures/112389_1-20.png` | 128x128 | 242 | indexed PNG | `ba1911ad9ff9f91b` |
| `Textures/112389_1-21.png` | 128x128 | 204 | indexed PNG | `ff5fb838fd6601f9` |
| `Textures/112389_1-22.png` | 128x128 | 245 | indexed PNG | `3319f68503266ee5` |
| `Textures/112389_1-23.png` | 128x128 | 257 | indexed PNG | `353736b930ed4f20` |
| `Textures/112389_1-3.png` | 128x128 | 195 | indexed PNG | `3cc76d0c526180b7` |
| `Textures/112389_1-4.png` | 128x128 | 229 | indexed PNG | `7dc25674b5b7fc7c` |
| `Textures/112389_1-5.png` | 128x128 | 255 | indexed PNG | `867d966583170c2e` |
| `Textures/112389_1-6.png` | 128x128 | 198 | indexed PNG | `6d431e90b3ce3b39` |
| `Textures/112389_1-7.png` | 128x128 | 258 | indexed PNG | `ef2610b32b11f0ec` |
| `Textures/112389_1-8.png` | 128x128 | 253 | indexed PNG | `d87a1553e43a19c8` |
| `Textures/112389_1-9.png` | 128x128 | 191 | indexed PNG | `70f63900f797349c` |
| `Textures/112389_2-0.png` | 16x51 | 102 | indexed PNG | `e98548df94238c62` |
| `Textures/112389_2-1.png` | 16x51 | 160 | indexed PNG | `66ad5c7b72598122` |
| `Textures/112389_2-10.png` | 16x51 | 167 | indexed PNG | `7ab322241bfc9444` |
| `Textures/112389_2-2.png` | 16x51 | 168 | indexed PNG | `6a436da7a76e1a5c` |
| `Textures/112389_2-3.png` | 16x51 | 168 | indexed PNG | `f87564f51ef21a4b` |
| `Textures/112389_2-4.png` | 16x51 | 165 | indexed PNG | `793f100da5a4c782` |
| `Textures/112389_2-5.png` | 16x51 | 168 | indexed PNG | `266686204b127ba7` |
| `Textures/112389_2-6.png` | 16x51 | 168 | indexed PNG | `7c6317264f067f10` |
| `Textures/112389_2-7.png` | 16x51 | 168 | indexed PNG | `98d45542c63262cc` |
| `Textures/112389_2-8.png` | 16x51 | 169 | indexed PNG | `1bf937877b162594` |
| `Textures/112389_2-9.png` | 16x51 | 169 | indexed PNG | `d0c9be15915b62af` |
| `Textures/112389_3-0.png` | 5x40 | 97 | indexed PNG | `404f7ccf1fa6965c` |
| `Textures/112389_3-1.png` | 5x40 | 120 | indexed PNG | `407e72fbf93f7253` |
| `Textures/112389_3-10.png` | 5x40 | 339 | indexed PNG | `59c44d1ff6115b88` |
| `Textures/112389_3-11.png` | 5x40 | 360 | indexed PNG | `70e2757bb0ed28c0` |
| `Textures/112389_3-12.png` | 5x40 | 386 | indexed PNG | `b045b7e3527d5b51` |
| `Textures/112389_3-13.png` | 5x40 | 412 | indexed PNG | `4ae184478772e988` |
| `Textures/112389_3-14.png` | 5x40 | 437 | indexed PNG | `2757de7e69512196` |
| `Textures/112389_3-15.png` | 5x40 | 456 | indexed PNG | `df380e7088138f4d` |
| `Textures/112389_3-16.png` | 5x40 | 501 | indexed PNG | `3f3be37fc4e7255f` |
| `Textures/112389_3-17.png` | 5x40 | 533 | indexed PNG | `27d4b60a22451883` |
| `Textures/112389_3-18.png` | 5x40 | 566 | indexed PNG | `76d50e089e7fd95e` |
| `Textures/112389_3-19.png` | 5x40 | 601 | indexed PNG | `badf1debb73ec11b` |
| `Textures/112389_3-2.png` | 5x40 | 144 | indexed PNG | `31fd4b1911419066` |
| `Textures/112389_3-20.png` | 5x40 | 604 | indexed PNG | `da332047dcc0253d` |
| `Textures/112389_3-3.png` | 5x40 | 159 | indexed PNG | `b52a9c6662a4135c` |
| `Textures/112389_3-4.png` | 5x40 | 180 | indexed PNG | `998daa04b8998de9` |
| `Textures/112389_3-5.png` | 5x40 | 205 | indexed PNG | `1bf3d3fdc442d8ff` |
| `Textures/112389_3-6.png` | 5x40 | 233 | indexed PNG | `b0054c252ec0beef` |
| `Textures/112389_3-7.png` | 5x40 | 247 | indexed PNG | `28568de0660de72f` |
| `Textures/112389_3-8.png` | 5x40 | 281 | indexed PNG | `42f427dbf6d35451` |
| `Textures/112389_3-9.png` | 5x40 | 310 | indexed PNG | `d16761aede517498` |
| `Free Rein.dll` | assembly | 49664 | bytes, read never run | `046de67c86ef34b0` |
| `HorseRidingOverhaul.dfmod.json` | text | 10659 | verbatim | `6030ea13d88e6df4` |
| `modsettings.json` | text | 21828 | verbatim | `c84f284a95b95e35` |
| `Sound/CamelDromedary_Adult_BellowA.ogg` | 1 ch, 22050 Hz, 96286 samples (4.367 s) | 32224 | Vorbis packets whole, Ogg container; setup 8d00698d | `3bac180036dd5788` |
| `Sound/CamelDromedary_Adult_ContactCallA.ogg` | 1 ch, 22050 Hz, 66889 samples (3.034 s) | 23144 | Vorbis packets whole, Ogg container; setup 8d00698d | `4628033b61b638d0` |
| `Sound/CamelDromedary_Adult_GrowlA.ogg` | 1 ch, 22050 Hz, 65554 samples (2.973 s) | 22699 | Vorbis packets whole, Ogg container; setup 8d00698d | `db57f5e64609f386` |
| `Sound/CamelDromedary_Adult_GruntA.ogg` | 1 ch, 22050 Hz, 59534 samples (2.700 s) | 22173 | Vorbis packets whole, Ogg container; setup 8d00698d | `0a316535dccd3c8f` |
| `Sound/CamelDromedary_Adult_SnortA.ogg` | 1 ch, 22050 Hz, 66149 samples (3.000 s) | 23183 | Vorbis packets whole, Ogg container; setup 8d00698d | `03516cfd9da58dea` |
| `Sound/CamelDromedary_Adult_SpitA.ogg` | 1 ch, 22050 Hz, 44843 samples (2.034 s) | 19327 | Vorbis packets whole, Ogg container; setup 8d00698d | `2345ba9e1047fca9` |
| `Sound/CamelDromedary_Adult_Yawn.ogg` | 1 ch, 22050 Hz, 96285 samples (4.367 s) | 30311 | Vorbis packets whole, Ogg container; setup 8d00698d | `2090c91ed06b513b` |
| `Sound/Horse Dismount 1.ogg` | 2 ch, 32000 Hz, 64056 samples (2.002 s) | 90747 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `a63a79a12e85ace4` |
| `Sound/Horse Dismount 2.ogg` | 2 ch, 44100 Hz, 79872 samples (1.811 s) | 86302 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `f848c3587211afb8` |
| `Sound/Horse Mount 1.ogg` | 2 ch, 32000 Hz, 76440 samples (2.389 s) | 101594 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `8058bf0676e04028` |
| `Sound/Horse Mount 2.ogg` | 2 ch, 44100 Hz, 85824 samples (1.946 s) | 103424 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `8b09b13401342a30` |
| `Sound/Horse Paw.ogg` | 2 ch, 32000 Hz, 139734 samples (4.367 s) | 200335 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `0a94fcc52e1d1689` |
| `Sound/Horse Rearup 1.ogg` | 2 ch, 32000 Hz, 76156 samples (2.380 s) | 103843 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `0f264b6f6ffeab37` |
| `Sound/Horse Rearup 2.ogg` | 2 ch, 32000 Hz, 71932 samples (2.248 s) | 98664 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `f60ebf1e8051fe73` |
| `Sound/Horse Rearup 3.ogg` | 2 ch, 32000 Hz, 89528 samples (2.798 s) | 124097 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `cbefff30114bfb81` |
| `Sound/Horse Snort 1.ogg` | 2 ch, 32000 Hz, 66052 samples (2.064 s) | 88916 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `a2a2336e76ddb6d8` |
| `Sound/Horse Snort 10.ogg` | 2 ch, 32000 Hz, 88038 samples (2.751 s) | 120041 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `7aad5494218c94b3` |
| `Sound/Horse Snort 2.ogg` | 2 ch, 32000 Hz, 66052 samples (2.064 s) | 89956 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `3cc2514a4e98dd81` |
| `Sound/Horse Snort 3.ogg` | 2 ch, 32000 Hz, 65925 samples (2.060 s) | 88960 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `003d63e251477c68` |
| `Sound/Horse Snort 4.ogg` | 2 ch, 32000 Hz, 59859 samples (1.871 s) | 76960 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `043a6b3c79791ee8` |
| `Sound/Horse Snort 5.ogg` | 2 ch, 32000 Hz, 92298 samples (2.884 s) | 103743 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `f654f89547f960ae` |
| `Sound/Horse Snort 6.ogg` | 2 ch, 32000 Hz, 64079 samples (2.002 s) | 89203 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `2f23b27ffdec01be` |
| `Sound/Horse Snort 7.ogg` | 2 ch, 32000 Hz, 57113 samples (1.785 s) | 76072 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `c689f08dd4a10d0e` |
| `Sound/Horse Snort 8.ogg` | 2 ch, 32000 Hz, 79917 samples (2.497 s) | 102465 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `604dc6df67c0b013` |
| `Sound/Horse Snort 9.ogg` | 2 ch, 32000 Hz, 79051 samples (2.470 s) | 111503 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `6f4bc35e10a580b6` |
| `Sound/fst_horse_sprint_back_01.ogg` | 2 ch, 32000 Hz, 20748 samples (0.648 s) | 33501 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `9e7e7beb171dbb3c` |
| `Sound/fst_horse_sprint_back_02.ogg` | 2 ch, 32000 Hz, 20102 samples (0.628 s) | 31667 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `22814ab2a9efa0c3` |
| `Sound/fst_horse_sprint_back_03.ogg` | 2 ch, 32000 Hz, 18734 samples (0.585 s) | 28919 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `a2e4779137ebc15d` |
| `Sound/fst_horse_sprint_back_04.ogg` | 2 ch, 32000 Hz, 20216 samples (0.632 s) | 31644 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `3d2587d7684967cb` |
| `Sound/fst_horse_sprint_back_05.ogg` | 2 ch, 32000 Hz, 23600 samples (0.738 s) | 35689 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `2940acd7885c5442` |
| `Sound/fst_horse_sprint_back_06.ogg` | 2 ch, 32000 Hz, 20822 samples (0.651 s) | 31691 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `2dc54e204b251606` |
| `Sound/fst_horse_sprint_front_01.ogg` | 2 ch, 32000 Hz, 23904 samples (0.747 s) | 36170 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `73ef862e8e1e6542` |
| `Sound/fst_horse_sprint_front_02.ogg` | 2 ch, 32000 Hz, 19964 samples (0.624 s) | 31022 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `70de16b9e3278e0a` |
| `Sound/fst_horse_sprint_front_03.ogg` | 2 ch, 32000 Hz, 26156 samples (0.817 s) | 38812 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `3c01ec6f846405f0` |
| `Sound/fst_horse_sprint_front_04.ogg` | 2 ch, 32000 Hz, 24548 samples (0.767 s) | 37263 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `cef048a58690dbc0` |
| `Sound/fst_horse_sprint_front_05.ogg` | 2 ch, 32000 Hz, 26866 samples (0.840 s) | 41257 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `87bedac03fee66ae` |
| `Sound/fst_horse_sprint_front_06.ogg` | 2 ch, 32000 Hz, 26284 samples (0.821 s) | 39867 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `d4b418e23a846095` |
| `Sound/horse_exterior_whinny_01.ogg` | 1 ch, 22050 Hz, 34824 samples (1.579 s) | 10316 | Vorbis packets whole, Ogg container; setup 6a5436bf | `23a5bbdf0a62887e` |
| `Sound/horse_exterior_whinny_02.ogg` | 1 ch, 22050 Hz, 46370 samples (2.103 s) | 11639 | Vorbis packets whole, Ogg container; setup 6a5436bf | `19716f19ada49f8e` |
| `Sound/horse_exterior_whinny_03.ogg` | 1 ch, 22050 Hz, 59303 samples (2.689 s) | 13017 | Vorbis packets whole, Ogg container; setup 6a5436bf | `77c4c95223590f87` |
| `Sound/horse_exterior_whinny_04.ogg` | 1 ch, 44100 Hz, 107245 samples (2.432 s) | 24514 | Vorbis packets whole, Ogg container; setup b720b682 | `a7669725d3c79773` |
| `Sound/horse_exterior_whinny_05.ogg` | 1 ch, 22050 Hz, 29555 samples (1.340 s) | 8996 | Vorbis packets whole, Ogg container; setup 6a5436bf | `09bd12e595ce1b15` |
| `Sound/horse_snort_1.ogg` | 1 ch, 48000 Hz, 46950 samples (0.978 s) | 13383 | Vorbis packets whole, Ogg container; setup 3747f5e3 | `c308962e48a30100` |
| `Sound/horse_snort_2.ogg` | 1 ch, 48000 Hz, 51850 samples (1.080 s) | 12810 | Vorbis packets whole, Ogg container; setup 782ee3ee | `852377402b92a293` |
| `Sound/horse_snort_3.ogg` | 1 ch, 48000 Hz, 89775 samples (1.870 s) | 18195 | Vorbis packets whole, Ogg container; setup aee2590e | `c08d572c2172e263` |
| `Sound/horse_snort_4.ogg` | 1 ch, 48000 Hz, 35821 samples (0.746 s) | 10493 | Vorbis packets whole, Ogg container; setup 2ba1a444 | `5a87f0b32ad946c0` |
| `Sound/horse_snort_5.ogg` | 1 ch, 48000 Hz, 35400 samples (0.738 s) | 10790 | Vorbis packets whole, Ogg container; setup 3747f5e3 | `3c2f9904dd647a19` |
| `Sound/horse_whinny.ogg` | 1 ch, 48000 Hz, 83266 samples (1.735 s) | 16218 | Vorbis packets whole, Ogg container; setup 84d3ac87 | `e3f742e3e05a6f13` |
| `Sound/horse_whinny-1.ogg` | 1 ch, 48000 Hz, 88989 samples (1.854 s) | 18301 | Vorbis packets whole, Ogg container; setup aee2590e | `ecee52afd4760ba1` |
| `Sound/horse_whinny-2.ogg` | 1 ch, 48000 Hz, 82012 samples (1.709 s) | 15991 | Vorbis packets whole, Ogg container; setup aee2590e | `f07bdf807f2cf10b` |
| `Sound/npc_horse_foot_walk_back_01.ogg` | 2 ch, 32000 Hz, 24214 samples (0.757 s) | 35347 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `c2e457fa7f50e81d` |
| `Sound/npc_horse_foot_walk_back_02.ogg` | 2 ch, 32000 Hz, 24274 samples (0.759 s) | 34609 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `3d116b3889580196` |
| `Sound/npc_horse_foot_walk_back_03.ogg` | 2 ch, 32000 Hz, 21315 samples (0.666 s) | 31759 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `dc42ee6702177893` |
| `Sound/npc_horse_foot_walk_back_04.ogg` | 2 ch, 32000 Hz, 22121 samples (0.691 s) | 32462 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `0a0b2e00b743e998` |
| `Sound/npc_horse_foot_walk_back_05.ogg` | 2 ch, 32000 Hz, 19837 samples (0.620 s) | 29961 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `4f1901e997dd77ff` |
| `Sound/npc_horse_foot_walk_back_06.ogg` | 2 ch, 32000 Hz, 23850 samples (0.745 s) | 35505 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `2497ba1d5de2b9f2` |
| `Sound/npc_horse_foot_walk_front_01.ogg` | 2 ch, 32000 Hz, 23594 samples (0.737 s) | 36012 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `3585915ae534590c` |
| `Sound/npc_horse_foot_walk_front_02.ogg` | 2 ch, 32000 Hz, 22898 samples (0.716 s) | 35847 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `85530513b9a8259d` |
| `Sound/npc_horse_foot_walk_front_03.ogg` | 2 ch, 32000 Hz, 23724 samples (0.741 s) | 36012 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `005f8e4facfa09e5` |
| `Sound/npc_horse_foot_walk_front_04.ogg` | 2 ch, 32000 Hz, 24715 samples (0.772 s) | 37611 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `ed805aa08015937c` |
| `Sound/npc_horse_foot_walk_front_05.ogg` | 2 ch, 32000 Hz, 21700 samples (0.678 s) | 32249 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `59e3131d2b5716ce` |
| `Sound/npc_horse_foot_walk_front_06.ogg` | 2 ch, 32000 Hz, 24860 samples (0.777 s) | 36040 | Vorbis packets whole, Ogg container; setup 6d39bf3e | `d73296a4a71a62e8` |
