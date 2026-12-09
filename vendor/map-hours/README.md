# Map Hours 1.2.3 - Arshvir Goraya (ported 1:1 from its IL; the manifest, settings, presets and the IL vendored)

**Map Hours 1.2.3** for Daggerfall Unity 1.1.0, by **Arshvir Goraya** (shipped
archive `MapHours - StandaloneWindows-796-1-2-3-1740176728.zip`, Nexus mod 796;
GUID `25676268-eb85-4f17-9f56-ad9f69fd96b8`; the manifest's ContactInfo is the
author's e-mail, kept out of this note). The mod's own description: "Shows
information about buildings in the map including opening/closing times and
building quality."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What it does in the port

While the exterior automap is up the mod appends, to every building
nameplate's tooltip, the hours the building keeps, whether it is open (or,
with `OpenIfUnlocked`, whether it is unlocked to you), and a shop's quality
as a band number and a word - each per building type behind the mod's own
24 sections, in the order and on the lines the ToolTips section says
(`GetStoredToolTipText`, IL_04ac). The port restates the text law in
`src/systems/mapHours.js` (Rust twin `tuo-ui-game townmap::hours`) over its
own hour tables and lock law (`systems/buildingLocks.js`), and the town
sheet's hover label takes the tail (`ui/town/townSheet.js`). The mod's
settings and its five presets are vendored verbatim.

Departures, both the port's data standing where the mod's would throw:
the mod copies DFU's 18-entry `openHours`/`closeHours` and indexes them by
building type, so a House2 or later type (18-24) would read past the table
(it special-cases House2 to a whole day, "(00:00 - 00:00)", which the port
keeps); the port reads its own 25-entry tables. `RevealUndiscoveredBuildings`
is carried as a key and read by the town sheet's own reveal door.

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `MapHours - StandaloneWindows-796-1-2-3-1740176728.zip` | `37d16662f721bdca` |
| `Mods/map hours.dfmod` | `74482d47d9854cc7` |
| `Map Hours.dll` (14,336 bytes, inside the bundle) | `c91043c8a65d7275` |

- `map-hours.dfmod.json` - the manifest, verbatim.
- `modsettings.json`, `modpresets.json` - the mod's settings (the ToolTips
  section and one per building type) and its five presets, verbatim.
- `il/Map_Hours.il.txt` - the DLL's IL, dumped with `tools/ilDump.py`
  (1,129 lines); read, never run.

What is NOT here: the bundle and the DLL (the IL stands for them).
