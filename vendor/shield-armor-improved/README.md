# Shield Armor Improved 1.0 - Harbinger451 (MODS-PLAN row 56; MB-I, DIRECTIVE 40)

**Shield Armor Improved 1.0** for Daggerfall Unity, by **Harbinger451** (shipped archive `Shield Armor Improved-912-1-0-1735936353.zip`, Nexus mod 912; GUID `f62e0c7a-d498-4d39-a6f0-519fff7782ec`; the manifest's ContactInfo is kept out of this note). The mod's own description: "The armor rating of shields will now scale according to the material they are made from."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file below is the shipped bundle's (a Unity AssetBundle), read with the tree's own UnityFS reader (`src/formats/unity/unityBundle.js`) and kept byte for byte - the pictures, which the bundle holds as Texture2D, are written as PNG at their own size.

| File | sha256 (first 16) |
|---|---|
| the zip, `Shield Armor Improved-912-1-0-1735936353.zip` | (not extracted here; listed by MODS-R) |
| `shield armor improved.dfmod` | `7c43b1665f86fc49` |

- `ShieldArmorImproved.cs`, `ShieldArmorImprovedItems.cs`, `Shield Armor Improved.dfmod.json`, `Shield Armor Improved ReadMe.txt` - The two shipped C# sources, the manifest and the readme table, verbatim; the law is restated in src/systems/shieldArmor/ and crates/tuo-entity/src/items/shield_armor.rs.
- `pack.json` - the registration (format tuo-pack, kind data, group combat); the switch, the Features row and the credit come from it.

What is NOT here: nothing is left out - the bundle holds no DLL, only the two sources and the manifest.
