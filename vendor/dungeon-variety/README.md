# Daggerfall Dungeon Variety 1.3 - demifiend000 (the bundle vendored as shipped; the rule law restated off its IL)

**Daggerfall Dungeon Variety 1.3** for Daggerfall Unity 1.1.1, by **demifiend000** (ContactInfo "Nexus mod page";
shipped archive `Daggerfall Dungeon Variety 1341 1.3 2026-09-13T19-57Z KRQQy2bRe.zip`, 44,746,379 bytes, sha256
`d78203e31c7503892619a5f9ae96591dbc0fdc1720150c7a40fa6d16d9b72695`, Nexus mod 1341; the bundle `daggerfall dungeon
variety.dfmod`, GUID `71f72c03-8795-4cc8-9d10-49a9ddabddce`; the manifest's own name for the mod is
`contextualdungeontextures`). The mod's own description (its manifest): "Adds some much needed variety to the dungeons
of the Iliac Bay based on dungeon type."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

| File | Bytes | sha256 |
|---|---|---|
| `daggerfall dungeon variety.dfmod` - the bundle, byte for byte as shipped | 47,673,614 | `0e2a4a7927a9beca53c86697bc21d5f2fa1087774f4b42ef23f62e17cb4db84b` |
| `contextualdungeontextures.dfmod.json` - the manifest TextAsset, its bytes (2,458 Files: the three json, the `.cs` listed but not bundled, 2,454 pictures) | 288,484 | `615a9c7aa6b85b74` (first 16) |
| `modsettings.json` - the settings TextAsset, its bytes | 9,347 | `f7cf7a8015547c15` |
| `Generated/replacement_rules.json` - the rules TextAsset, its bytes (`ConditionalReplacementRules` v1, 2,454 rules) | 2,065,497 | `ff175980aefd83fb` |
| `il/DaggerfallDungeonVariety.il.txt` - the DLL's every method body as CIL (`tools/ilDump.py`), the port's source for the law | 274,110 | `29a0d4309ff9ecbb` |
| (inside the bundle, not written out) `DaggerfallDungeonVariety.dll` - read for its IL, **never run**; 43,414,528 bytes because it embeds `DaggerfallDungeonVariety.MaterialMaps.zip` (the optional normal/height/gloss maps) | 43,414,528 | `c47ca958959b3f14` |

## What the mod is

2,454 Texture2D pictures (2,439 RGB24 and 15 RGBA32; 1,217 at 64x32, 1,213 at 64x64 - the dungeon tile sizes - 15 at
128x64 and 9 at 128x128) named
`<set>_tex_base<AAA>_<R>_rendered<BBB>_<R>`: for a dungeon TYPE (`<set>` = the DungeonTypes name lower-cased:
`scorpionnest`, `naturalcave`, `mine`, `prison`, `vampirehaunt`, `desecratedtemple`, `barbarianstronghold`,
`volcaniccaves`, `spidernest`, `harpynest`, `laboratory`, `giantstronghold`, `dragonsden`, `crypt`, `coven`,
`orcstronghold`, `humanstronghold`, `ruinedcastle`, `cemetery` - every DungeonTypes member but NoDungeon), the picture
to draw where a mesh's BASE archive/record (`119`-`124`/`168` before the dungeon texture table, or a pass-through
archive such as `22`, `47`, `68`, `121`, `147`, `321`, `341`) comes out RENDERED as archive BBB after the table. One
rule per picture in `replacement_rules.json` (`Target` = that base/rendered pair, `Conditions` = `DungeonType Equals
<Type>`, `Replacement.AssetKey` = the picture's name). A 43 MB DLL (`ContextualDungeonTexturesMod`, 111 methods) that
reads the rules, keeps a profile per dungeon type (its toggle in modsettings "Dungeon Types", all ON as shipped) and
swaps the materials of the dungeon the player enters. `modsettings.json` also carries "Material Maps" (Normal, Height,
Metallic-Gloss - all OFF as shipped) drawn from the zip inside the DLL: not carried here (the port's dungeon materials
take no maps).

The law, as the IL has it (`il/DaggerfallDungeonVariety.il.txt`; the port's restatement is `src/world/dungeon/
dungeonVariety.js`, Rust `crates/tuo-stages/src/dungeon_variety/`):

1. `BuildDefaultDungeonProfiles` + `LoadPublicDungeonTypeSettings`: a profile per `DungeonTypes` value but 255
   (NoDungeon): `Prefix` = the name with everything but letters and digits dropped, lower-cased (`NormalizePrefix`);
   `Enabled` = the "Dungeon Types" toggle of that name (true when the settings are missing). `CanonicalArchive`
   (20 for Mine, 22 for NaturalCave, 23 otherwise) and `RemappedArchives` (19-23) are the authoring export's and the
   diagnostic line's; nothing in the replacement reads them.
2. `OnDungeonSet` (DaggerfallDungeon.OnSetDungeon): a main-story dungeon (`IsMainStoryDungeon(Summary.ID)`) is left
   alone; a dungeon whose profile is on goes through `ApplyCanonicalDungeonTexturePolicy`: the dungeon's
   `DungeonTextureTable` is cloned aside and **`ResetDungeonTextureTable()` is called - the table becomes DFU's
   DefaultTextureTable `{119, 120, 122, 123, 124, 168}`** (DungeonTextureTables.cs), so the classic per-dungeon
   archive draw (`RandomTextureTableClassic`, seeded on the LocationId) no longer applies: the six slots render as
   themselves and only the exit door (74) still shifts by the climate base. `OnDungeonExited` restores the clone.
3. `OnDungeonEntered` (PlayerEnterExit.OnTransitionDungeonInterior): `ReplaceDungeonTextures` walks every
   `DaggerfallMesh`'s shared materials: the slot's key is `MaterialReader.ReverseTextureKey(GetDefaultTextures()[slot])`
   -> (base archive, record) - or, for a mesh that keeps no key, the material's name `TEXTURE.nnn [Index=n]` with
   rendered = base; rendered archive = `DungeonTextureTables.ApplyTextureTable(base, DungeonTextureTable, ClimateType)`.
   `TryResolveReplacement(type, "Texture", "DaggerfallArchive", base, record, rendered, record)` walks the rules IN
   FILE ORDER and the FIRST `Enabled` rule whose `Target` lists match (`DoesRuleTargetMatch`: a named AssetType or
   Provider must equal the ask's; each of Archives / Indices / RenderedArchives / RenderedIndices, when it has members,
   must hold the ask's number) and whose `Conditions` all hold (`DoRuleConditionsMatch`: `DungeonType` against
   `DungeonTypes.ToString()`, `InteriorExterior` against the literal "DungeonInterior", any other type fails the rule;
   `EvaluateStringCondition`: `Values` when any else `Value`, `Equals`/`In` true on a match, `NotEquals`/`NotIn` on a
   miss, any other operator false) names the picture by `Replacement.AssetKey` lower-cased - when
   `replacementTextures` (every bundled picture by its lower-cased name, `DiscoverReplacementTextures`) carries it. A
   new material with that `_MainTex` replaces the slot (`VisualPriorityDecision` defers to a loose-file replacement
   or a later-loaded mod of the same name - the port's tiers decide that order). `Priority` is read and never consulted.
4. `ReplaceDungeonBillboards` (a coroutine after load) walks the flats as `("Billboard", "DaggerfallFlat", archive,
   record, archive, record)`; the shipped rules carry no Billboard target, so no flat is touched. The automap's
   materials are replaced the same way (`OnAutomapMaterialsInjected`).

A consequence pinned as shipped: with the table reset to the default, base and rendered coincide for every table slot,
so only the **682** rules whose rendered archive equals their base (and the pass-through archives') can ever fire; the
other **1,772** rules name a rendered archive (`019`, `020`, `022`, `023`, `319`, `368`, `419`, `468`...) the reset never
yields. They are the mod's (generated "exact-v18" over an authoring catalogue of observed pairs), carried verbatim and
pinned (`test/world/mbw_dungeon_variety.test.js`), not pruned.

## How it is read

- The bundle is NOT a generic texture mod to the doors: its pictures are not archive-named, so
  `vendor/tuo-mod-policy.json` carries `"daggerfall dungeon variety": { "ownLaw": true, "take": [] }` and the Rust
  bundle door (`tuo_dfmod::door::ModSet::load`) passes it by, as the JS attached-mod door would. The port's own law
  opens it: JS `src/systems/dungeonVarietyPack.js` fetches the served file the first time a dungeon under an enabled
  profile asks and opens it in the bundle client's worker (`openUnityBundle`), `rgba(key)` per picture, kept; Rust
  `tuo_dfmod::bundle::UnityBundle::open` over the vendored path (`crates/tuo-stages/src/dungeon_variety/pictures.rs`).
- The rules: `Generated/replacement_rules.json` read once (a lazy chunk in the web build) by `readReplacementRules`.
- The table: `src/world/dungeon/dungeonLayout.js` asks `dungeonVarietyTextureTable(dfLocation)` before the classic
  table - DFU's default table for an ordinary dungeon under an enabled profile, the classic draw otherwise; Rust
  `tuo_world::rdb::build` is the twin's host seam (MB-W's report, `## Shared lines`).
- The pictures on the meshes: the JS context's `remap` (`src/scenes/dungeonContext.js:485`) and the sub-mesh upload
  (`src/world/texRemap.js remapSubMeshes`) are where `dungeonVarietyTexture(typeName, base, record, rendered, record)`
  hands a named picture in place of the record's - the host line is queued (`## world.js queue`); until it lands the
  pack resets the table (the dungeon draws the DEFAULT set, not the climate's) and the per-type pictures wait on the
  upload door.
- The switch: `pack.json` (`Enabled`, ON) through the pack door; the nineteen per-type toggles are the mod's
  `modsettings.json` rows, read as the pack's own settings of those names where stored, else ON. Online the pictures are
  the player's own (cosmetic); the table reset is the client's draw of the same geometry.

What is NOT here: the DLL's code is never run (its IL is read); the material-map zip inside the DLL is not extracted;
the `.cs` the manifest lists (`UniqueDungeonTextures_v20_0_11_LoadOrder_PROTOTYPE.cs`) is named in `Files` but is not a
TextAsset of the bundle - nothing to carry.

## Raven Wright (DIRECTIVE 41) - one law, two placers

`rw-palette.json` (`dungeonVariety.js rwPalette()` over the rules, written by tools/mbwRwPalette.mjs, test-pinned equal)
lists eighteen `texture-set` kits - one per dungeon type with rules (`dungeon-variety.<prefix>`), its pictures named
inside the bundle (`<bundle>#<key>`). A handcrafted dungeon's RW file carries `{ placed_by: 'rw', kit:
'dungeon-variety.<set>' }` at dungeon scope; the layout reads it as `dfLocation.dungeonVariety` and
`dungeonVarietyProfile({ placed })` takes the set's type in place of the location's dungeon type - the same reset and
the same rule walk the procedural placer runs (Rust `profile(.., placed_set)`). The seam the RW dungeon loader needs is
listed in MB-W's report under `## Shared lines` for lane RW-MODS.
