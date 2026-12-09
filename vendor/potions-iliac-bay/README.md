# Potions of Illiac Bay 1.13 - azimovhaas8 (MODS-PLAN row 47; MB-I, DIRECTIVE 40)

**Potions of Illiac Bay 1.13** for Daggerfall Unity, by **azimovhaas8** (shipped archive `Potions of Illiac Bay 1.13 for DFU 0.12.3-142-1-13-163338616.zip`, Nexus mod 142; GUID `1fb784d4-4948-457d-9863-996c77753db4`; the manifest's ContactInfo is kept out of this note). The mod's own description: "This mod adds new potions to the list of potion mixers and potion sellers. New potions also can be found in loot piles and taken from dead enemies."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file below is the shipped bundle's (a Unity AssetBundle), read with the tree's own UnityFS reader (`src/formats/unity/unityBundle.js`) and kept byte for byte - the pictures, which the bundle holds as Texture2D, are written as PNG at their own size.

| File | sha256 (first 16) |
|---|---|
| the zip, `Potions of Illiac Bay 1.13 for DFU 0.12.3-142-1-13-163338616.zip` | (not extracted here; listed by MODS-R) |
| `potions of illiac bay.dfmod` | `d340f008f3c8907d` |
| the DLL inside it | `c38929fdc8ae3fb1` |

- `NewPotionsForApothecaries.dfmod.json`, `il/Potions_of_Illiac_Bay.il.txt` - The manifest and the DLL's IL dump (the bundle carries no source); the twelve recipes and the two new effects are restated in src/systems/potionsIliacBay.js and crates/tuo-entity/src/effects/potions_iliac.rs.
- `pack.json` - the registration (format tuo-pack, kind data, group loot); the switch, the Features row and the credit come from it.

What is NOT here: the DLL itself (read with tools/ilDump.py, never run); the Linux and OSX bundles.
