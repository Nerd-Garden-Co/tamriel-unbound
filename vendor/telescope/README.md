# Telescope 1 - Asesino (ported 1:1 from its shipped source; the manifest, settings, readme and the three sources vendored)

**Telescope 1** for Daggerfall Unity 0.10.17, by **Asesino** (shipped archive
`Telescope Windows Version-72-1-0-1581562993.zip`, Nexus mod 72; GUID
`b7345018-50d2-4b14-8670-e9132885063f`; the manifest carries no description
and no contact). The readme's own words: "This mod creates a working
telescope that you can use indoors and outdoors."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What it does in the port

A `Telescope` item (QuestItems' first template renamed, TEXTURE.208 record
4 - Daggerfall's own art - at the mod's price) is added to every open
alchemist's shelves when a trade window opens (`CheckAlchemist`,
`AddTelescope`); used from the pack it opens a zoom view - the field of
view walked down a ladder of magnifications (`PopulateZoomLevel`), the
wheel or two keys stepping it, a black lens with a clear circle over the
screen, the player held still until the exit key or Escape. The port
restates the law in `src/systems/telescope.js` (Rust twin `tuo-ui-game
inventory::telescope`); the shelf, use, camera and lens hosts are the
world's one-liners (MB-U report). Settings verbatim; the three key dropdowns
map to the port's key codes through `keyFromDropDown`.

Pinned as written: the readme says "high quality Alchemy shops"; the code
stocks every alchemist (`CheckAlchemist` tests the building type alone).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `Telescope Windows Version-72-1-0-1581562993.zip` | `04ff985bea75260b` |
| `telescope.dfmod` | `d3905a7b6bc18f57` |

- `telescope.dfmod.json` - the manifest, verbatim.
- `modsettings.json` - its five sections (three key dropdowns, the price, the overlay pair), verbatim.
- `Telescope_Readme.txt` - the mod's own readme, verbatim.
- `Telescope.cs`, `AddTelescope.cs`, `_startTelescopes.cs` - **the author's own
  sources, shipped inside the bundle** as TextAssets, verbatim. The port's
  law is these files, cited by line.

What is NOT here: the bundle; no DLL ships.
