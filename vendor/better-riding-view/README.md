# Better Riding View 1.1.0 - Arshvir Goraya (ported 1:1 from its IL; the manifest, settings, presets and the IL vendored)

**Better Riding View 1.1.0** for Daggerfall Unity 1.1.0, by **Arshvir Goraya**
(shipped archive `BetterRidingView - StandaloneWindows-791-1-1-0-1729654600.zip`,
Nexus mod 791; GUID `ec12235e-22f9-41b1-90b8-1cf4409fdb6e`; the manifest's
ContactInfo is the author's e-mail, kept out of this note; an optional
dependency on Eye Of The Beholder). The mod's own description: "Provides a
better and customizable view when riding a horse/cart."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What it does in the port

The mod takes over `TransportManager`'s horse draw: the sprite's vertical
offset follows the camera's pitch between two angles and two positions
(`GetHorseTextureOffset`, IL_0778), it drifts with a turn and lerps back
(`LateUpdate`, IL_0a41), and over a jump it eases up by a (randomised)
height and back down on landing through one of twenty-two easings
(AHEasing's, which the mod copies - `BetterRidingViewEasing`). The port
restates all of it in `src/systems/ridingView.js` (Rust twin
`tuo-world travel::transport::riding_view`), every number the mod's own
setting, and the mount rig draws the sprite at the law's rect
(`player/mountRig.js`). Settings and the four presets are vendored verbatim.

NOT carried: the Eye Of The Beholder and Roleplay & Realism compatibility
arms (`Compatibility.*`) - the port's own third-person and enhanced-riding
lanes decide what draws; and `HorseWhipFix`, a workaround for a DFU texture
the port does not share.

Pinned as the IL has it (a mod bug, kept): `GetMaxHorseJumpHeight` (IL_0720)
passes the weighted range where the random fraction should go, so a random
jump always reaches the centre position.

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `BetterRidingView - StandaloneWindows-791-1-1-0-1729654600.zip` | `9bc24156e17768e7` |
| `Mods/better riding view.dfmod` | `03e41a22c98a8cae` |
| `Better Riding View.dll` (14,848 bytes, inside the bundle) | `fbbaf6c0bf4a5b50` |

- `better-riding-view.dfmod.json` - the manifest, verbatim.
- `modsettings.json`, `modpresets.json` - its four sections and four presets, verbatim.
- `il/Better_Riding_View.il.txt` - the DLL's IL, dumped with `tools/ilDump.py` (1,420 lines); read, never run.

What is NOT here: the bundle and the DLL (the IL stands for them).
