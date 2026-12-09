**DIEP - Rosy's Residences 1.1** for Daggerfall Unity, by **RosyTheRascal & PRAEst76** (shipped archive `Rosy's Residences-Windows-1053-1-1-2026-06-21T15-00Z`, Nexus mod 1053; GUID `7d449ed9-f8f8-4d3b-99f8-01563df7bb5e`). The mod's own description: "Furnishes residential interiors to add life and detail to the Iliac". Its manifest depends on `daggerfall expanded textures`, `elves & beastfolk - resources`, `new paintings`, `rmb resource pack`, `diep - rosy's resources`.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): permission is granted for every mod of E:\Mods2.** RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

WHAT IT IS. 4277 building records (`<BLOCK>.RMB-<index>-building<n>`), each a residential interior furnished by the author over the classic record - by building type 0: 8, 1: 42, 5: 7, 13: 28, 15: 9, 17: 28, 18: 2982, 19: 312, 20: 861; by quality 2: 37, 3: 6, 4: 651, 5: 475, 6: 715, 7: 417, 8: 416, 9: 154, 10: 191, 11: 134, 12: 602, 13: 18, 14: 28, 15: 53, 16: 366, 17: 10, 18: 2, 19: 2. Carried as ONE WD3 world-data pack (`WorldDataPack/rosys-residences.pack.json.gz`, 550394 bytes gzipped): the author's edits over the player's own BLOCKS.BSA, every shared piece stored once, every file rebuilt by the runtime's own reader and refused if one sha256 differed from the author's (tools/worldDataPackBuild.mjs). The door serves a record wherever the block stands (src/scenes/modWorldData.js, crates/tuo-world/src/worlddata/door.rs).

WHAT THE LAYOUTS LEAN ON. The records place 135 model ids ARCH3D.BSA has not got: Rosy's Resources' 42069-42086 (the recoloured beds) and 69420-69473 (vendored by M2-13, drawn), the RMB Resource Pack's 74226, and ids no vendored pack carries - 45074 (41), 45076 (6463), 45078 (146), 45081 (13345), 45082 (995), 45084 (333), 45086 (22), 45087 (373), 45104 (165), 45105 (53), 45110 (31483), 45111 (224), 45112 (21), 45113 (46), 45114 (32), 45115 (15), 45116 (409), 45117 (161), 45120 (22), 45121 (194), 45122 (30), 45129 (6586), 45131 (210), 45134 (14), 45135 (97), 45136 (171), 45137 (127), 45138 (57), 45139 (44), 45140 (28), 45158 (170), 45159 (150), 45160 (40), 45161 (32), 45162 (47), 45163 (191), 45164 (31), 45186 (6410), 45190 (725), 45191 (653), 45192 (25), 45194 (13), 45198 (31), 45205 (25), 45206 (25), 79010 (59), 79011 (116), 79012 (77), 79013 (77), 79014 (49), 79015 (87), 79016 (40), 79017 (98), 79018 (139), 79019 (22), 79020 (64), 79021 (17), 79022 (7), 79023 (91), 79024 (42), 79025 (26), 79026 (76), 79027 (54), 79028 (38), 79029 (86), 79030 (61) - which stand as nothing (the ASSET RULE: missing art degrades and is never invented; these are the `new paintings` and other dependencies the inventory listed as absent). Flats past the classic archives: Rosy's Resources' 56790 (drawn through the loose texture door), Elves & Beastfolk's 1300-1305 (vendored by M2-8, the people's pictures), the RMB pack's 1210, DET's 10009-10028 (the port's stand-ins) and 1021/1025 (no pack carries them; nothing drawn). The full tally is pinned (test/formats/worldData/rosys_residences.test.js).

THE BUNDLE'S SHADOWED FILES. The records sit under `Buildings/` and `Buildings/Expansion/`, and 69 names appear in both: 0 with the same bytes, 69 different. DFU loads a TextAsset by its short name and Unity's bundle answers the first match in the container, so the port carries what DFU loads and does NOT carry the shadowed expansion variants:
- `ALCHAL01.RMB-1221-building1.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/alchal01.rmb-1221-building1.json`, 21657 bytes)
- `ALCHAL01.RMB-1221-building18.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/alchal01.rmb-1221-building18.json`, 21661 bytes)
- `ALCHBL01.RMB-284-building12.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/alchbl01.rmb-284-building12.json`, 33122 bytes)
- `ALCHBL01.RMB-284-building13.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/alchbl01.rmb-284-building13.json`, 33120 bytes)
- `ALCHGL01.RMB-56-building12.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/alchgl01.rmb-56-building12.json`, 33122 bytes)
- `ALCHGL01.RMB-56-building13.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/alchgl01.rmb-56-building13.json`, 33120 bytes)
- `ARMRBM00.RMB-1281-building8.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrbm00.rmb-1281-building8.json`, 34345 bytes)
- `ARMRBM00.RMB-1281-building9.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrbm00.rmb-1281-building9.json`, 34345 bytes)
- `ARMRBM01.RMB-717-building4.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrbm01.rmb-717-building4.json`, 36792 bytes)
- `ARMRBM01.RMB-717-building5.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrbm01.rmb-717-building5.json`, 36788 bytes)
- `ARMRBM01.RMB-717-building6.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrbm01.rmb-717-building6.json`, 34345 bytes)
- `ARMRGM00.RMB-558-building8.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrgm00.rmb-558-building8.json`, 34345 bytes)
- `ARMRGM00.RMB-558-building9.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrgm00.rmb-558-building9.json`, 34345 bytes)
- `ARMRGM01.RMB-223-building3.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrgm01.rmb-223-building3.json`, 34345 bytes)
- `ARMRGM01.RMB-223-building4.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrgm01.rmb-223-building4.json`, 36788 bytes)
- `ARMRGM01.RMB-223-building5.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/armrgm01.rmb-223-building5.json`, 36792 bytes)
- `BANKBL00.RMB-666-building0.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bankbl00.rmb-666-building0.json`, 34342 bytes)
- `BANKBL01.RMB-65-building1.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bankbl01.rmb-65-building1.json`, 36790 bytes)
- `BANKBL01.RMB-65-building2.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bankbl01.rmb-65-building2.json`, 36788 bytes)
- `BANKBL01.RMB-65-building4.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bankbl01.rmb-65-building4.json`, 57473 bytes)
- `BANKBM01.RMB-670-building10.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bankbm01.rmb-670-building10.json`, 57472 bytes)
- `BANKBM01.RMB-670-building6.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bankbm01.rmb-670-building6.json`, 57475 bytes)
- `BANKBM01.RMB-670-building7.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bankbm01.rmb-670-building7.json`, 57475 bytes)
- `BANKBM01.RMB-670-building9.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bankbm01.rmb-670-building9.json`, 33122 bytes)
- `BOOKAM01.RMB-821-building9.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bookam01.rmb-821-building9.json`, 21660 bytes)
- `BOOKBL01.RMB-814-building1.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bookbl01.rmb-814-building1.json`, 36790 bytes)
- `BOOKBL01.RMB-814-building5.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/bookbl01.rmb-814-building5.json`, 36792 bytes)
- `CUSTAA09.RMB-64-building5.json` (shadowed: `assets/game/mods/rosysresidences/buildings/expansion/custaa09.rmb-64-building5.json`, 21657 bytes)
- `FARMAA07.RMB-798-building0.json` (shadowed: `assets/game/mods/rosysresidences/buildings/farmaa07.rmb-798-building0.json`, 20407 bytes)
- `FIGHBL00.RMB-677-building10.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighbl00.rmb-677-building10.json`, 50678 bytes)
- `FIGHBL00.RMB-677-building9.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighbl00.rmb-677-building9.json`, 50681 bytes)
- `FIGHBM00.RMB-705-building1.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighbm00.rmb-705-building1.json`, 30832 bytes)
- `FIGHBM00.RMB-705-building2.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighbm00.rmb-705-building2.json`, 33122 bytes)
- `FIGHBM00.RMB-705-building3.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighbm00.rmb-705-building3.json`, 50681 bytes)
- `FIGHBM00.RMB-705-building7.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighbm00.rmb-705-building7.json`, 30832 bytes)
- `FIGHGL00.RMB-106-building10.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighgl00.rmb-106-building10.json`, 50678 bytes)
- `FIGHGL00.RMB-106-building9.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighgl00.rmb-106-building9.json`, 50681 bytes)
- `FIGHGM00.RMB-113-building1.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighgm00.rmb-113-building1.json`, 30832 bytes)
- `FIGHGM00.RMB-113-building2.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighgm00.rmb-113-building2.json`, 33122 bytes)
- `FIGHGM00.RMB-113-building3.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighgm00.rmb-113-building3.json`, 50681 bytes)
- `FIGHGM00.RMB-113-building7.json` (shadowed: `assets/game/mods/rosysresidences/buildings/fighgm00.rmb-113-building7.json`, 30832 bytes)
- `GEMSAL03.RMB-303-building14.json` (shadowed: `assets/game/mods/rosysresidences/buildings/gemsal03.rmb-303-building14.json`, 20410 bytes)
- `KHORAL01.RMB-862-building13.json` (shadowed: `assets/game/mods/rosysresidences/buildings/khoral01.rmb-862-building13.json`, 20411 bytes)
- `KHORAL01.RMB-862-building5.json` (shadowed: `assets/game/mods/rosysresidences/buildings/khoral01.rmb-862-building5.json`, 20407 bytes)
- `MAGEAA04.RMB-827-building6.json` (shadowed: `assets/game/mods/rosysresidences/buildings/mageaa04.rmb-827-building6.json`, 20411 bytes)
- `MAGEAA09.RMB-811-building6.json` (shadowed: `assets/game/mods/rosysresidences/buildings/mageaa09.rmb-811-building6.json`, 20407 bytes)
- `MAGEAA13.RMB-835-building8.json` (shadowed: `assets/game/mods/rosysresidences/buildings/mageaa13.rmb-835-building8.json`, 20411 bytes)
- `PAWNAL03.RMB-857-building8.json` (shadowed: `assets/game/mods/rosysresidences/buildings/pawnal03.rmb-857-building8.json`, 20411 bytes)
- `RESIBS02.RMB-1190-building2.json` (shadowed: `assets/game/mods/rosysresidences/buildings/resibs02.rmb-1190-building2.json`, 32132 bytes)
- `RESIBS03.RMB-881-building2.json` (shadowed: `assets/game/mods/rosysresidences/buildings/resibs03.rmb-881-building2.json`, 34343 bytes)
- `RESIGS02.RMB-164-building0.json` (shadowed: `assets/game/mods/rosysresidences/buildings/resigs02.rmb-164-building0.json`, 32132 bytes)
- `RESIGS03.RMB-165-building0.json` (shadowed: `assets/game/mods/rosysresidences/buildings/resigs03.rmb-165-building0.json`, 34343 bytes)
- `TEMPAAC0.RMB-550-building14.json` (shadowed: `assets/game/mods/rosysresidences/buildings/tempaac0.rmb-550-building14.json`, 20411 bytes)
- `THIEAM00.RMB-556-building10.json` (shadowed: `assets/game/mods/rosysresidences/buildings/thieam00.rmb-556-building10.json`, 20410 bytes)
- `THIEAM00.RMB-556-building4.json` (shadowed: `assets/game/mods/rosysresidences/buildings/thieam00.rmb-556-building4.json`, 20407 bytes)
- `TVRNAL06.RMB-340-building1.json` (shadowed: `assets/game/mods/rosysresidences/buildings/tvrnal06.rmb-340-building1.json`, 20409 bytes)
- `TVRNAM00.RMB-561-building12.json` (shadowed: `assets/game/mods/rosysresidences/buildings/tvrnam00.rmb-561-building12.json`, 20409 bytes)
- `TVRNAM00.RMB-561-building15.json` (shadowed: `assets/game/mods/rosysresidences/buildings/tvrnam00.rmb-561-building15.json`, 20408 bytes)
- `TVRNAM00.RMB-561-building4.json` (shadowed: `assets/game/mods/rosysresidences/buildings/tvrnam00.rmb-561-building4.json`, 20408 bytes)
- `TVRNAM01.RMB-1215-building10.json` (shadowed: `assets/game/mods/rosysresidences/buildings/tvrnam01.rmb-1215-building10.json`, 20410 bytes)
- `TVRNAS02.RMB-568-building7.json` (shadowed: `assets/game/mods/rosysresidences/buildings/tvrnas02.rmb-568-building7.json`, 20410 bytes)
- `TVRNBS02.RMB-276-building0.json` (shadowed: `assets/game/mods/rosysresidences/buildings/tvrnbs02.rmb-276-building0.json`, 34346 bytes)
- `TVRNGS02.RMB-761-building0.json` (shadowed: `assets/game/mods/rosysresidences/buildings/tvrngs02.rmb-761-building0.json`, 34346 bytes)
- `WEAPAS00.RMB-95-building0.json` (shadowed: `assets/game/mods/rosysresidences/buildings/weapas00.rmb-95-building0.json`, 20410 bytes)
- `WEAPAS00.RMB-95-building3.json` (shadowed: `assets/game/mods/rosysresidences/buildings/weapas00.rmb-95-building3.json`, 20411 bytes)
- `WEAPBS01.RMB-172-building3.json` (shadowed: `assets/game/mods/rosysresidences/buildings/weapbs01.rmb-172-building3.json`, 33121 bytes)
- `WEAPBS01.RMB-172-building6.json` (shadowed: `assets/game/mods/rosysresidences/buildings/weapbs01.rmb-172-building6.json`, 32132 bytes)
- `WEAPGS01.RMB-104-building3.json` (shadowed: `assets/game/mods/rosysresidences/buildings/weapgs01.rmb-104-building3.json`, 33121 bytes)
- `WEAPGS01.RMB-104-building6.json` (shadowed: `assets/game/mods/rosysresidences/buildings/weapgs01.rmb-104-building6.json`, 33122 bytes)


The fourteen billboard-scale xml (1210_17-0.xml, 1300_3-0.xml, 1300_4-0.xml, 1300_6-0.xml, 1300_7-0.xml, 1300_8-0.xml, 1301_1-0.xml, 1301_2-0.xml, 1301_3-0.xml, 1302_0-0.xml, 1302_1-0.xml, 1302_2-0.xml, 1305_0-0.xml, 1307_5-0.xml) ride as data under `Textures/`; their scales are Elves & Beastfolk's and the RMB pack's records, read by the host that registers that pack's xml (reported to WIRE under M2-13's Shared lines). The manifest `rosysresidences - windows.dfmod.json` is verbatim; the assembly `DIEP - Rosy's Residences.dll` (read never run) carries no law of its own the port needs - the mod's behaviour is its data.

- bundle sha256 `323ab6137405a238a73bffed9f7e26d06b5a9dfbcf7d10c8928e8bbd2aaada02`

| file | bytes | sha256 (first 16) |
|---|---|---|
| `Textures/1210_17-0.xml` | 89 | `a3e36546eaf0aef1` |
| `Textures/1300_3-0.xml` | 87 | `503c5811769e0379` |
| `Textures/1300_4-0.xml` | 89 | `013b92e96227bb00` |
| `Textures/1300_6-0.xml` | 89 | `013b92e96227bb00` |
| `Textures/1300_7-0.xml` | 89 | `4a656bf13f05e8e5` |
| `Textures/1300_8-0.xml` | 89 | `013b92e96227bb00` |
| `Textures/1301_1-0.xml` | 89 | `89912ef0c25fffa4` |
| `Textures/1301_2-0.xml` | 89 | `89912ef0c25fffa4` |
| `Textures/1301_3-0.xml` | 89 | `89912ef0c25fffa4` |
| `Textures/1302_0-0.xml` | 89 | `2f38a25503dca8d2` |
| `Textures/1302_1-0.xml` | 89 | `2f38a25503dca8d2` |
| `Textures/1302_2-0.xml` | 89 | `2f38a25503dca8d2` |
| `Textures/1305_0-0.xml` | 89 | `013b92e96227bb00` |
| `Textures/1307_5-0.xml` | 89 | `013b92e96227bb00` |
| `WorldDataPack/rosys-residences.pack.json.gz` | 550394 | `782947ac3d2ec8f8` |
| `facts.json` | 4711 | `c2cad163c2b077db` |
| `pack.json` | 2045 | `463f409a34f05dc9` |
| `rosysresidences - windows.dfmod.json` | 391146 | `e798d8bb1dffa78f` |
| `rw-palette.json` | 2715394 | `26f3c9ad54019df5` |
