# Thieves Guild Pimps And Pushers (items) 2.0 - Harbinger451 (MODS-PLAN row 67; MB-I, DIRECTIVE 40)

**Thieves Guild Pimps And Pushers (items) 2.0** for Daggerfall Unity, by **Harbinger451** (shipped archive `Thieves Guild Pimps And Pushers-716-2-0-1774467278.zip`, Nexus mod 716; GUID `8a700b72-1ea0-4153-802a-7a9c9eb028e6`; the manifest's ContactInfo is kept out of this note). The mod's own description: "Expands on the Thieves Guild's involvement in Prostitution and the Drugs Trade. Adds NEW Quests and Drugs, which are now more prevalent, but using, selling or carrying illegal drugs might get you arrested."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file below is the shipped bundle's (a Unity AssetBundle), read with the tree's own UnityFS reader (`src/formats/unity/unityBundle.js`) and kept byte for byte - the pictures, which the bundle holds as Texture2D, are written as PNG at their own size.

| File | sha256 (first 16) |
|---|---|
| the zip, `Thieves Guild Pimps And Pushers-716-2-0-1774467278.zip` | (not extracted here; listed by MODS-R) |
| `thieves guild pimps and pushers.dfmod` | `4d1fdf940c7623bc` |
| the DLL inside it | `a666948ee4ab7b06` |

- `ItemTemplates.json`, `SpellIcons/DrugSpellIcons.json`, `Thieves Guild Pimps And Pushers.dfmod.json`, `il/Thieves_Guild_Pimps_And_Pushers.il.txt`, `Textures/`, `SpellIcons/`, `Shaders/` - The eight item rows (ItemTemplates.json), the eight drug pictures 1560-1567 and the DrugSpellIcons sheet with its json (out of the bundle at their own size), the ScreenFx noise texture, the manifest and the DLL's IL dump; the law is restated in src/systems/drugs/ and crates/tuo-entity/src/items/drugs/.
- `pack.json` - the registration (format tuo-pack, kind data, group loot); the switch, the Features row and the credit come from it.

What is NOT here: the DLL itself (read with tools/ilDump.py, never run); the quests and their list (vendor/thieves-guild-pimps-and-pushers, MB-Q3); the compiled ScreenFx shader (no source in the bundle).
