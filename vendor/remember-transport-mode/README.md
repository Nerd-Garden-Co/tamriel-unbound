# Remember Transport Mode 1.1.1 - Arshvir Goraya (ported 1:1 from its IL; the manifest and the IL vendored)

**Remember Transport Mode 1.1.1** for Daggerfall Unity 1.1.0, by **Arshvir
Goraya** (shipped archive `RememberTransportMode - StandaloneWindows-785-1-1-1-1740176011.zip`,
Nexus mod 785; GUID `5d5d083f-b08f-46f8-8f8b-09c8a4f1b17a`; the manifest's
ContactInfo is the author's e-mail, kept out of this note). The mod's own
description: "Automatically sets transport mode when exiting interior
locations to what you entered with."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What it does in the port

DFU's `TransportManager.HandleTransition` puts a rider on foot at a
building's or a dungeon's door and has no arm for the way out. The mod
keeps the mode you entered with in its save data and sets it again on
`OnTransitionExterior` / `OnTransitionDungeonExterior`; a ship boarding
or landing puts the stored mode back rather than overwriting it, and a
teleport's change is dropped once. The port restates that law in
`src/systems/rememberTransportMode.js` (its Rust twin
`crates/tuo-world/src/travel/transport/remember.rs`), every rule cited to
the IL offset it was read at, and keeps the stored mode under the port's
own storage seam (`dfjs-remember-transport`) where the mod keeps
`storedTransportMode` in its save data. One switch, `Enabled`, the
port's own (the mod ships no modsettings).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `RememberTransportMode - StandaloneWindows-785-1-1-1-1740176011.zip` | `63c20cb6a2b34998` |
| `Mods/remember transport mode.dfmod` | `215f3908d115d54e` |
| `Remember Transport Mode.dll` (6,656 bytes, inside the bundle) | `78318b476d948f6c` |

- `remember-transport-mode.dfmod.json` - the manifest, verbatim: title,
  version 1.1.1, author, DFUnity 1.1.0, the GUID, the three files it was
  built from (`RememberTransportMode.cs`, `RememberTransportModeModSaveData.cs`,
  the manifest).
- `il/Remember_Transport_Mode.il.txt` - the DLL's IL, dumped with
  `tools/ilDump.py` (255 lines). The port's law is this dump; the DLL
  itself is read, never run, and not carried.

What is NOT here: the bundle and the DLL (the IL stands for them).
