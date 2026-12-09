# Field Alchemical Kit 1.12 - azimovhaas8 (MODS-PLAN row 26; MB-I, DIRECTIVE 40)

**Field Alchemical Kit 1.12** for Daggerfall Unity, by **azimovhaas8** (shipped archive `Field Alchemical Kit 1.12-156-1-12-1629065193.zip`, Nexus mod 156; GUID `b4d544b4-2402-4350-abed-8686e25a7f79`; the manifest's ContactInfo is kept out of this note). The mod's own description: "Adds a Field Alchemical Kit in alchemical shops as an alternative to guild potion mixers."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file below is the shipped bundle's (a Unity AssetBundle), read with the tree's own UnityFS reader (`src/formats/unity/unityBundle.js`) and kept byte for byte - the pictures, which the bundle holds as Texture2D, are written as PNG at their own size.

| File | sha256 (first 16) |
|---|---|
| the zip, `Field Alchemical Kit 1.12-156-1-12-1629065193.zip` | (not extracted here; listed by MODS-R) |
| `field alchemical kit .dfmod` | `93ebd2754d108057` |
| the DLL inside it | `32cd5e40c4ec80c0` |

- `ItemTemplates.json`, `FieldAlchemicalLab.dfmod.json`, `il/Field_Alchemical_Kit.il.txt`, `Textures/` - The item row (ItemTemplates.json), the kit's own picture 901_0-0 (out of the bundle at its own size), the manifest and the DLL's IL dump; the law is restated in src/systems/fieldAlchemicalKit.js and crates/tuo-entity/src/items/field_kit.rs.
- `pack.json` - the registration (format tuo-pack, kind data, group loot); the switch, the Features row and the credit come from it.

What is NOT here: the DLL itself (read with tools/ilDump.py, never run); the Linux and OSX bundles (the same assets).
