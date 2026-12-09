# Come Sail Away 2.1.3 - RedRoryOTheGlen (ported 1:1 off the assembly)

**Come Sail Away 2.1.3** for Daggerfall Unity 1.1.1, by **RedRoryOTheGlen**
(Nexus mod 1131; GUID `dbe3e8ff-9059-45f1-a8be-732bb6000df7`; the
manifest's ContactInfo is the author's e-mail, kept out of this note).
The mod's own description: "Adds a usable boat and sailing mechanics."
Its assembly's namespace is *ComeSailAwayMod*: one MonoBehaviour,
`ComeSailAway`, and ten small classes beside it - `Boat`,
`ComeSailAwaySaveData` (with `PlacedBoatData` and `MapMarkerData`), the two
item classes `ItemBoatParts` and `ItemBoatDeed`, `WaterWalkingSilent`,
`FixDeformations`, `ApplyGameTextures` and `RudderAnimationEventListener`.

2.1 was handed over by Nerd-Garden-Co on 2026-09-26 (the zip
`Come_Sail_Away_1131_2.1_2026-06-22T11-24Z_FKUUdDR9a`, one file:
`Mods/come sail away.dfmod` - "All mods attached are to be compatible and
implemented 1:1"), lifting the hold of 2026-09-25 ("Let's hold off on sail
away"). 2.1.3 came in with E:\Mods2 (DIRECTIVE 42, 2026-11-29; the zip
`Come-Sail-Away-1131-2-1-3-2026-11-27T09-05Z-rxSSknzz4`, the same one-file
shape; sha256 of the bundle
`46f5945c1bfaa1710bf7d93c2987489604bfb2441770b675dfec015a19764a7b`) and
lane M2-7 refreshed this folder to it.

**Permission: granted - the owner's word for every E:\Mods2 mod (DIRECTIVE
42, 2026-11-29: "permissions have been give on all mods"), on top of the 2.1
hand-over above. The archive carries no licence text and no readme.**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## 2.1 -> 2.1.3 (M2-7, 2026-11-29)

The two assemblies were dumped with `tools/ilDump.py` and compared method
by method (`il/DIFF-2.1-to-2.1.3.md` is the record; `il/Come_Sail_Away.2.1.3.il.txt`
the dump of the shipped one - read, never run). Nothing of the sailing, the
waves, the placement ray, the collision, the cargo rule, the sails and the
wind, the items and shops, the console or the audio moved. What did:

- **The ports.** `IsNearPort` asks `HasPort(summary)` over the assembly's own
  table `portLocationIds` (417 map ids baked into its `.cctor`, masked to
  their low twenty bits) in place of the location's `PortTownAndUnknown`
  byte. The table is `Tables/portLocationIds.json` (read off the DLL's data
  with `tools/ilFieldData.py`); it is Travel Options' port list number for
  number (`src/systems/travel/travelPorts.js`), 378 once masked, and holds
  every MAPS.BSA location the byte flags (343) and Hazelnut's 35 more - so
  the host's `csaIsPortTown` (`hasPortFor` first) already answered the same
  for every pixel. `src/systems/comeSailAway/comeSailAwayPorts.js`.
- **A boat's place in its own pixel's frame.** `GetLocalBoatPosition` /
  `GetGlobalBoatPosition`: the transform less (or plus) the world's offset
  between the player's pixel and the boat's own (819.2 m a pixel) and the
  world compensation's height. `Boat.Position` holds the local place: set at
  placement (both `SetBoatPositionAndDirection` overloads - the pixel
  overload takes the player's pixel for a null now, and logs the pixel), as
  the helm is left, at every recentre of the helm's boat, and in the save;
  `UpdateBoatVisibility` stands a boat shown again at `GetGlobalBoatPosition`;
  `OnPositionUpdate` moves only a boat in sight (2.1's "shown, then moved"
  arm is gone - the local place carries a hidden boat); `RestoreSaveData`
  reads the local place as saved and no longer the compensation delta;
  `GetSaveData` writes it. That is the author's answer to the lost boat the
  port had fixed its own way (FIELD-CSA1, 2026-09-29: every boat moved, in
  sight or not) - the port now follows 2.1.3, and FIELD-CSA1's arm is
  retired. The four new `Debug.Log` lines are the host's `log` seam.
- **OnPostFastTravel** also shows or hides every boat for the pixel arrived
  at and lays the waves again.
- **StopSailingDelayed** does nothing with no helm held.
- **MessageReceiver** answers two more: `GetAllBoatGameObjects` (every
  boat's root) and `GetBoatIndexFromGameObject` (`data as GameObject`'s
  index, -1 for a stranger).
- **OnGUI's map** is drawn at the map's own scale (`screenScaleMapX/Y`: the
  screen over 1280 x 720) and centred on the screen rect; `LeftClickOnMap`
  and `RightClickOnMap` still take the widget's scale and 2.1's rect - the
  two differ where the scales do (2.1.3's own, kept as is).
- **Start** registers `WaterWalkingSilent` as an effect template
  (`RegisterEffectTemplate(..., true)`) - the port's `registerModEffectKind`
  (AUDIT PRE-MERGE 0928 S3) is the same door, already there.
- **The prefabs.** The hull roots are renamed (`Dingy` -> `DingyHull`,
  `Galleon` -> `GalleonHull`, `Trireme` -> `TriremeHull`, `Carrack` ->
  `CarrackHull`, `OldSkiffHullWaterCull` -> `OldSkiffWaterCull`); no mesh,
  component or value moved. The port walks nothing by those names.
- The manifest, the settings and the item templates are byte for byte 2.1's
  but the version line.

## What is here

- `come-sail-away.dfmod.json` - the shipped manifest, verbatim (the
  bundle carries it as `ComeSailAway.dfmod`): title, version 2.1.3,
  author, DFUnity 1.1.1, the GUID, and the 336 files it was built from.
- `modsettings.json` - the shipped settings, verbatim: ten sections
  (Controls, WindDirectionWidget, Waves, Cargo, Audio, Handling,
  SailingAssist, Compatibility, Map, Debug) and four unnamed spacers.
  `src/systems/modSettings.js` restates every key under the vendor key
  `come-sail-away`, section and name joined with a dot
  (`Waves.Distance`), with the port's own `Enabled` in front. Three keys
  ship that the assembly never reads (`Handling.BadTack`,
  `Handling.BadTackMultiplier`, `SailingAssist.AutoStowGaffSails`); they
  are declared, and do nothing, as in DFU. 2.1.3 adds no key.
- `ItemTemplates.json` - the mod's two item templates, the bundle's text
  verbatim: 1320 "Parts of" (a boat packed up to carry, 120 kg) and 1321
  "Deed to" (0.5 kg). The file ends its array with a trailing comma,
  which DFU's parser takes (FullSerializer's `fsJsonParser` reads an
  element, skips one comma and stops at the bracket -
  `TextAssetReader.Merge` hands it the text as shipped); a strict JSON
  reader does not, so the port reads it as DFU does.
- `Come Sail Away.dll` - the shipped 2.1.3 assembly, byte for byte (sha256
  `b2a6af83c41fb6144b4c6e896bc59ee13e8e13e96a6474939f62e880136f44bc`). The
  bundle's manifest lists seven C# files, all compiled into it; the port's
  law is this assembly, read back to C#, and the port's modules cite it by
  class and member name (`ComeSailAway.UpdateWind`,
  `Boat.modifierCargoThreshold`...).
- `il/` - `Come_Sail_Away.2.1.3.il.txt`, the assembly's every method body as
  CIL (`tools/ilDump.py`), and `DIFF-2.1-to-2.1.3.md`, the method-level
  diff against 2.1.
- `Tables/portLocationIds.json` - the 417 port ids (above).

- `Textures/` - the mod's own texture archive, 112395, as far as it is
  the author's, written by `tools/comeSailAwayExtract.mjs` after each
  picture was measured against every record of every TEXTURE file:
  - `112395_0-0.png` (a 52x41 splash) and `112395_1-<0..23>.png` (the
    wind widget's arrow, 24 frames) - the author's drawings, indexed PNGs
    of the bundle's pixels;
  - `112395_2-base0.paint.png`, `112395_2-base1.paint.png` and
    `derived.json` - the waves' 32 frames. Every crest pixel of a frame is
    Daggerfall's own snow (TEXTURE.303 record 1) repeated across it, so
    the frames are carried as what the author drew over it: two paints
    (the troughs and the wave shapes, the crests as a key colour), each
    scrolled down the same sixteen steps, and for each frame its paint,
    scroll and the snow's phase. `src/formats/derivedTexture.js`
    `composeTiledPicture` rebuilds a frame from the player's own record -
    the tool checked every rebuild exact against the bundle's frame;
  - `textures.json` - each picture's import settings (point-sampled, one
    mip; the waves repeat, the rest clamp).
  Of the bundle's 60 pictures, 57 are carried this way; the other three
  are not the author's (below).
- `come-sail-away.files.json` - every file the extractor writes under
  `Textures/`, with the bundle's sha256: the listing `test/tooling/doctrine.test.js`
  holds that folder to, both ways. The bundle's own manifest cannot be that
  authority here, because it names pictures the port does not carry.
- `Sounds/` - the five clips the assembly loads (`ComeSailAway.Start`:
  SmallShipAmbience, ShipExteriorAmbience2, Oars_In, Oars_Sweep,
  Oars_Out), each the bundle's own Vorbis audio, packet for packet, in an
  Ogg stream rebuilt around it (Unity stores a clip as an FMOD bank with
  its Vorbis headers stripped; `tools/lib/fsb5Vorbis.mjs` puts them back,
  the setup header from `vendor/vorbis-fsb-setups/`), and `sounds.json`
  (channels, rate, samples, length).
- `Sounds/unplayed/` (M2-7) - the three clips the mod ships and never plays,
  carried as data: `All_Together.ogg` remuxed as the five above (its setup
  header, 0x8d00698d, is vendored); `oars_cut_1.fsb` and `oars_cut_2.fsb`
  (stereo 44.1 kHz) as the bundle's own FSB5 banks byte for byte, because
  their setup header (0x6d39bf3e) is not in `vendor/vorbis-fsb-setups/` -
  a remux loses nothing later; `sounds.json` says which is which.

- `Models/` - the boats, read out of the bundle (`tools/lib/unityScene.mjs`):
  - `prefabs.json` - the twelve prefabs the assembly asks DFU for (`SpawnBoat`:
    112410 + hull - the dinghy, the old skiff, the galleon, the trireme, the
    carrack) and the seven trigger boxes (112400-112406), each the tree
    `GetBoatTransforms` walks by name - every node's name, active flag,
    layer, position, rotation and scale, its components and its children,
    in Unity's order - with the components that are the same shared (1,147
    nodes, 482 components);
  - `meshes.json` + `meshes.bin` - the 209 meshes they draw and collide
    with: position, normal, uv0 and the one-bone skin index, the index
    buffer and its submeshes, a skinned mesh's bind poses (the tangents and
    the extra UV sets the models were imported with are not written: no
    shader the boats wear reads them);
  - `materials.json` - the 46 materials (a `TEXTURE.AAA_R` material's
    picture is the player's own, through DFU's `RuntimeMaterials`);
  - `animation.json` - the 5 animator controllers, their 26 overrides and
    the 141 clips they play, each clip's curves as Unity's compiled muscle
    clip holds them;
  - `rigging.json` (M2-7) - the five hulls fed to naval v2's rigging contract
    (`docs/naval-rigging.md`): for each hull (and each of the Large Boat's
    seven sail plans) the contract name each existing part answers to and
    the node it is, by measurement (`tools/comeSailAwayRigging.mjs` - masts
    by their place along the hull, sails by their mast and height, a square
    sail's spar as its yard), the parts the contract has no word for (the
    carrack's fourth and fifth masts and their lateens), the crew flats the
    legacy read mistakes for masts, and what every hull lacks (stays,
    shrouds, ratlines, sheets, halyards, a bowsprit - the mod draws no
    standing or running rigging). `src/systems/naval/v2/riggingAliases.js`
    reads it; nothing is invented for a part a hull has not got.
  - `extras/` (M2-7) - what the bundle holds beyond the law's own set, as
    data: the 36 prefabs the assembly never asks for (`prefabs.json`: the
    loose `boat*` variants, the eleven crew flats, the eight lanterns, the
    hammock and the stove, the Small Ballista, the flag, the wake, oar,
    rudder and current effects), the 19 meshes the main set does not carry
    (`meshes.json` + `meshes.bin`: the ballista's three, the skiff's and
    dinghy's own hulls and rudders, and thirteen no prefab names - the
    `Cog`, `RowBoat` and `PersonalNeeds` models' pieces), the 8 materials
    only they wear, and the 2 clips no controller plays
    (`animation.json`: the skiff's and trireme's `Rudder Disembarked`).
  The bundle's 29 `.fbx` and 143 `.anim` files are Unity imports: a model
  is its meshes and its skinned sails' bones (in the prefab trees), an
  `.anim` its muscle clip - all 228 meshes and all 143 clips are now
  carried between `Models/` and `Models/extras/`.
- `rw-palette.json` (M2-7, DIRECTIVE 41) - the mod's things a handcrafted
  harbour or interior can hold, for Raven Wright's Dungeon tab: the five
  hulls as moored dressing, the Small Ballista, the hammock, the stove, the
  flag, the eight lanterns and the eleven crew flats (28 entries; the law is
  `src/systems/comeSailAway/csaPlaced.js`, a placed hull is never a Boat).

## What is NOT here, and why

- **Record 3 of archive 112395** (1000x500): it is Daggerfall's own
  travel map - `TRAV0I00.IMG`'s 320x160 interior scaled up - which the
  mod draws the boat's position on. The port builds it from the player's
  own file.
- **The snow under the waves' crests** - TEXTURE.303 record 1, the
  player's own (above).
- **Unity's own pictures** - `Default-Particle`, `Default-ParticleSystem`
  and the two Bayer dither tables: the engine's, not the author's.
- **Unity's own primitives** (a cube, a sphere, a plane) that a few nodes
  point at: they are named as such (`{ builtin: 'Cube' }`), not carried.
- **The Daggerfall textures the boats wear.** A material named
  `TEXTURE.AAA_R` is Daggerfall's texture archive AAA, record R, which
  the mod (`ApplyGameTextures`) and the port both load from the player's
  own ARENA2 at run time.
- **The three shaders** (`DaggerfallWaveDither`, `TerrainMask`, a dither):
  read as reference for the port's own passes, never ported as they are.

`node tools/comeSailAwayExtract.mjs "<come sail away.dfmod>" --arena2 <ARENA2>`
writes `Textures/`, `Sounds/`, `Sounds/unplayed/`, `Models/` and
`Models/extras/` from the shipped bundle; the output is a function of the
bundle and the ARENA2 alone. `node tools/comeSailAwayRigging.mjs` writes
`Models/rigging.json` off `Models/prefabs.json`.

The page for the whole port is the design notes.
