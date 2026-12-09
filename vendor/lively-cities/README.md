**Lively Cities 1.3.4** for Daggerfall Unity, by **Cliffworms** (shipped archive `Lively Cities-239-1-3-4-1775337525.zip`, Nexus mod 239; GUID `8445fd1c-7455-4c18-8850-70e1416c5c4f`). The mod's own description: "Populates the streets of Daggerfall's cities and settlements with static NPCs.".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): permission is granted for every mod of E:\Mods2.** The author's own readme grants it: "The mod may be distributed/translated without my authorization as long as I am credited as the author. Spread the love!"

The seven rows of the mod's own flat-replacement table are carried as `FlatRules/10-lively-cities.json` in the port's rule shape (tools/m2FlatRules.mjs); the schedule its assembly runs is re-written as `src/world/livelyCities.js` off the IL under `il/`. The 119 world-data files (117 `<BLOCK>.RMB-<index>-building<n>` records and the whole MARKAA00/MARKAA01 blocks) ride the world-data door's loose arm (scenes/modWorldData.js; Rust tuo-world worlddata/door.rs) behind the pack's switch - M2-8b, pinned both trees. THE MARKAA00 RULE (MODS-PLAN section 8): `vendor/red-lantern-guild` ships the whole MARKAA00.RMB too, and the door keys by file name; the guild's block stands above this one (WORLD_DATA_PRIORITY: red-lantern-guild 6, lively-cities 5) because its hall, factions and quests are built on it, while this block's street people are dressing - so while both packs are on, Lively Cities' MARKAA00 people are not stood (its MARKAA01 and its 117 building records are unaffected). Laying this block's flats onto whichever MARKAA00 is served (the Immersive Travel layer's shape) is the better answer and is left as a later lane's.

Read out of the shipped bundle with the client's own `src/formats/unity/unityBundle.js` by `tools/m2FlatPacksExtract.mjs`; every picture is written as an indexed PNG where it fits one and RGBA where it does not, read back and compared with the texel before it is written, so nothing is resampled or repainted. Re-run the tool without `--write` to prove the tree carries every file byte for byte.

- archive sha256 `3e5005c0000455620a25757bcffb3530d774cc63b5b9fe98b8060d7df569843d`
- bundle sha256 `e515f34826c59cab25f1699651e9e9df85803b5204e121943872285e3251eafe`

What is NOT here: The shipped readme and the loose `FlatReplacements/` table are not copied here - the table is converted into `FlatRules/10-lively-cities.json` instead (tools/m2FlatRules.mjs). The assembly is read (its IL is under `il/`), never run.

| file | size | bytes | how | sha256 (first 16) |
|---|---|---|---|---|
| `Textures/1200_14-0.png` | 130x302 | 6899 | indexed PNG | `49df91979d7ceaf1` |
| `Textures/1200_15-0.png` | 158x330 | 7917 | indexed PNG | `acf662e3084e5721` |
| `Textures/1200_17-0.png` | 158x330 | 7933 | indexed PNG | `ed9e53b67beb9ef6` |
| `Textures/1200_19-0.png` | 152x322 | 8599 | indexed PNG | `bae34267490b35c1` |
| `Textures/1200_53-0.png` | 40x74 | 1013 | indexed PNG | `a6b03c6d90ff7728` |
| `Textures/1200_53-1.png` | 40x74 | 1012 | indexed PNG | `8ea4594661c9ad9b` |
| `Textures/1200_53-10.png` | 40x74 | 1004 | indexed PNG | `d648775781a33f7b` |
| `Textures/1200_53-11.png` | 40x74 | 1007 | indexed PNG | `3e00c39f8f7e38e2` |
| `Textures/1200_53-12.png` | 40x74 | 1003 | indexed PNG | `c3025126eaa657e1` |
| `Textures/1200_53-13.png` | 40x74 | 1000 | indexed PNG | `0399ccbfa7844b97` |
| `Textures/1200_53-14.png` | 40x74 | 995 | indexed PNG | `05a3dd802710060b` |
| `Textures/1200_53-15.png` | 40x74 | 992 | indexed PNG | `98434d915cef6a29` |
| `Textures/1200_53-16.png` | 40x74 | 992 | indexed PNG | `50560d09416fc153` |
| `Textures/1200_53-17.png` | 40x74 | 996 | indexed PNG | `a60c294c860921e6` |
| `Textures/1200_53-18.png` | 40x74 | 993 | indexed PNG | `5b2bec76d28b7549` |
| `Textures/1200_53-19.png` | 40x74 | 992 | indexed PNG | `43b43ba2d6dd61b5` |
| `Textures/1200_53-2.png` | 40x74 | 1012 | indexed PNG | `1b176e441bfdb3be` |
| `Textures/1200_53-20.png` | 40x74 | 992 | indexed PNG | `32698cec2336ff8f` |
| `Textures/1200_53-21.png` | 40x74 | 993 | indexed PNG | `277ddb579c59318d` |
| `Textures/1200_53-22.png` | 40x74 | 994 | indexed PNG | `96c79f530ebd645e` |
| `Textures/1200_53-23.png` | 40x74 | 991 | indexed PNG | `a86c58dc89571a4d` |
| `Textures/1200_53-24.png` | 40x74 | 994 | indexed PNG | `f73d013cf1c83561` |
| `Textures/1200_53-25.png` | 40x74 | 996 | indexed PNG | `627a088248a5526f` |
| `Textures/1200_53-26.png` | 40x74 | 1000 | indexed PNG | `e2c65141e3296e6d` |
| `Textures/1200_53-27.png` | 40x74 | 1004 | indexed PNG | `ee85f2966b217bd6` |
| `Textures/1200_53-28.png` | 40x74 | 1007 | indexed PNG | `a9a7d7da82bef612` |
| `Textures/1200_53-29.png` | 40x74 | 1003 | indexed PNG | `41587ac1b65a90e6` |
| `Textures/1200_53-3.png` | 40x74 | 1013 | indexed PNG | `777809cdd12e2ad8` |
| `Textures/1200_53-30.png` | 40x74 | 1001 | indexed PNG | `987430603ffc965b` |
| `Textures/1200_53-4.png` | 40x74 | 1012 | indexed PNG | `1b176e441bfdb3be` |
| `Textures/1200_53-5.png` | 40x74 | 1013 | indexed PNG | `bc46c841f7d36a6d` |
| `Textures/1200_53-6.png` | 40x74 | 1015 | indexed PNG | `2999e40e07f9057b` |
| `Textures/1200_53-7.png` | 40x74 | 1012 | indexed PNG | `3589b35eec61c477` |
| `Textures/1200_53-8.png` | 40x74 | 1001 | indexed PNG | `9be9cafafc27c224` |
| `Textures/1200_53-9.png` | 40x74 | 1003 | indexed PNG | `5f8092d59042f52a` |
| `Textures/1200_54-0.png` | 40x69 | 775 | indexed PNG | `2dfa6ab03bdb610b` |
| `Textures/1200_54-1.png` | 40x69 | 778 | indexed PNG | `bccad8245f3ebe0b` |
| `Textures/1200_54-10.png` | 40x69 | 768 | indexed PNG | `9bbc1a9ffdbdb593` |
| `Textures/1200_54-11.png` | 40x69 | 769 | indexed PNG | `f444be1e0d2b85b1` |
| `Textures/1200_54-12.png` | 40x69 | 769 | indexed PNG | `4c325e96caea08fe` |
| `Textures/1200_54-13.png` | 40x69 | 769 | indexed PNG | `c3ffa23c644c28bf` |
| `Textures/1200_54-14.png` | 40x69 | 767 | indexed PNG | `f54d01bef3d4eddf` |
| `Textures/1200_54-15.png` | 40x69 | 768 | indexed PNG | `8897ebdee4becc12` |
| `Textures/1200_54-16.png` | 40x69 | 797 | indexed PNG | `0a56f60642480ed8` |
| `Textures/1200_54-17.png` | 40x69 | 784 | indexed PNG | `df9fbdfead3e5ce1` |
| `Textures/1200_54-18.png` | 40x69 | 779 | indexed PNG | `6e7e9b5bf7506c2b` |
| `Textures/1200_54-19.png` | 40x69 | 775 | indexed PNG | `8f3d668fafc704ed` |
| `Textures/1200_54-2.png` | 40x69 | 781 | indexed PNG | `d1e2da00777bc443` |
| `Textures/1200_54-20.png` | 40x69 | 779 | indexed PNG | `6e7e9b5bf7506c2b` |
| `Textures/1200_54-21.png` | 40x69 | 775 | indexed PNG | `2dfa6ab03bdb610b` |
| `Textures/1200_54-22.png` | 40x69 | 775 | indexed PNG | `445b4cd2b1416797` |
| `Textures/1200_54-23.png` | 40x69 | 773 | indexed PNG | `2e5229ccb3743be4` |
| `Textures/1200_54-24.png` | 40x69 | 775 | indexed PNG | `1f287d7212a9c15f` |
| `Textures/1200_54-25.png` | 40x69 | 774 | indexed PNG | `8958e5c8c4a60068` |
| `Textures/1200_54-26.png` | 40x69 | 775 | indexed PNG | `445b4cd2b1416797` |
| `Textures/1200_54-27.png` | 40x69 | 776 | indexed PNG | `921f713980ef4ed3` |
| `Textures/1200_54-28.png` | 40x69 | 778 | indexed PNG | `f402133cc800a0b5` |
| `Textures/1200_54-29.png` | 40x69 | 777 | indexed PNG | `b0da80140a0d2586` |
| `Textures/1200_54-3.png` | 40x69 | 776 | indexed PNG | `de5f8f8a594374d4` |
| `Textures/1200_54-30.png` | 40x69 | 776 | indexed PNG | `51df35054c6883a2` |
| `Textures/1200_54-31.png` | 40x69 | 777 | indexed PNG | `650d663ea8775a29` |
| `Textures/1200_54-4.png` | 40x69 | 779 | indexed PNG | `d0d18c4a8566eca3` |
| `Textures/1200_54-5.png` | 40x69 | 770 | indexed PNG | `e50fb34fe4b64e1f` |
| `Textures/1200_54-6.png` | 40x69 | 768 | indexed PNG | `be0b2efcd8f9b09d` |
| `Textures/1200_54-7.png` | 40x69 | 767 | indexed PNG | `3c6cdae3ec678396` |
| `Textures/1200_54-8.png` | 40x69 | 767 | indexed PNG | `e494a12e49a59200` |
| `Textures/1200_54-9.png` | 40x69 | 767 | indexed PNG | `febf90968b2ed631` |
| `Textures/1210_10-0.png` | 7x15 | 205 | indexed PNG | `255cb721d3a4eb3d` |
| `Textures/1210_11-0.png` | 7x15 | 209 | indexed PNG | `3a98dddd3f77213d` |
| `Textures/1210_12-0.png` | 7x15 | 213 | indexed PNG | `f02b7930c7ab9764` |
| `Textures/1210_13-0.png` | 42x26 | 607 | indexed PNG | `ff9a6113caabf53f` |
| `Textures/1210_14-0.png` | 42x26 | 447 | indexed PNG | `2039b635721bf1e8` |
| `Textures/1210_15-0.png` | 42x26 | 463 | indexed PNG | `0057681510e0951f` |
| `Textures/1210_16-0.png` | 42x26 | 583 | indexed PNG | `f9e5b3524f52ecde` |
| `Textures/1210_17-0.png` | 34x27 | 452 | indexed PNG | `1e07a104daeb75b0` |
| `Textures/1210_18-0.png` | 29x24 | 425 | indexed PNG | `0be386c82cfcfc31` |
| `Textures/1210_19-0.png` | 10x26 | 341 | indexed PNG | `3dcc3c12133b1aaa` |
| `Textures/1210_20-0.png` | 10x26 | 333 | indexed PNG | `1d9d629578ba45f6` |
| `Textures/1210_8-0.png` | 38x31 | 859 | indexed PNG | `fd89d24d7a88208b` |
| `Textures/1210_9-0.png` | 38x31 | 883 | indexed PNG | `ac267ef6c7b58612` |
| `Textures/1230_21-0.png` | 97x162 | 4659 | indexed PNG | `d146b57c9d0bd95d` |
| `Textures/218_5-0.png` | 23x39 | 437 | indexed PNG | `f9f93254261b3b3d` |
| `Textures/540_22-0.png` | 18x73 | 568 | indexed PNG | `c3690cbf781eaa05` |
| `Textures/540_27-0.png` | 18x38 | 429 | indexed PNG | `2a45b47b20c5ce26` |
| `Textures/540_3-0.png` | 9x19 | 208 | indexed PNG | `598859107991e98f` |
| `Textures/540_4-0.png` | 15x21 | 278 | indexed PNG | `56bf56c7fb554340` |
| `Lively Cities.dll` | assembly | 6144 | bytes, read never run | `c544613b43425e0e` |
| `LivelyCities.dfmod.json` | text | 17468 | verbatim | `03c215175278a886` |
| `Textures/1200_14-0.xml` | text | 197 | verbatim | `898bcb9deb673bfd` |
| `Textures/1200_15-0.xml` | text | 89 | verbatim | `177285ddb107d0f8` |
| `Textures/1200_17-0.xml` | text | 197 | verbatim | `898bcb9deb673bfd` |
| `Textures/1200_19-0.xml` | text | 199 | verbatim | `613e9498254de9cd` |
| `Textures/1210_17-0.xml` | text | 89 | verbatim | `cece921349a3f3bd` |
| `Textures/1210_18-0.xml` | text | 89 | verbatim | `a3e36546eaf0aef1` |
| `Textures/1230_21-0.xml` | text | 92 | verbatim | `eff6a874b53aedeb` |
| `WorldData/` (119 files) | world data | 7041829 | verbatim | `9f76418cc5361c43` over the sorted `<name> <sha16>` lines |
