# Weapon Widget 1.6.5 - RedRoryOTheGlen (ported 1:1; 1.6 WW1, refreshed to 1.6.5 by M2-3)

**Weapon Widget 1.6.5** for Daggerfall Unity 1.1.1, by **RedRoryOTheGlen**
(Nexus mod 860; the manifest's ContactInfo is the author's e-mail, kept
out of this note). The mod's own description: "Custom first-person
weapon sprite handler for new features." It replaces DFU's `FPSWeapon`
with a clone (`FPSWeaponClone`) that draws the classic weapon sprite
with nine modules - Swings, Ambidexterity, Offset, Bob, Inertia, Step,
DoubleScaleTextures, TrueTextureSize, Recoil - each its own switch.

Nerd-Garden-Co handed the shipped zip (`Weapon_Widget-860-1-6`) over on
2026-09-14: "This is our next mod I want to add 1:1 while also having it
work with morrowind's first person view."

**Permission: granted. Nerd-Garden-Co holds the author's permission to use and implement this mod in Tamriel Unbound (owner's record 2026-11-27: "permission given for all those mods"). The textures are carried under the owner's record of 2026-11-29 (DIRECTIVE 40/42); RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## 1.6.5 (M2-3, 2026-11-29)

The owner's `E:\Mods2` drop (`tuo-mods2-2026-11-29`, `Weapon Widget`) carries
**1.6.5** (`Weapon Widget.dfmod`, 2,099,155 bytes, sha256
`d22ba4995028cfe312e573654642b51a34508316c4f425a6595e3aeb0a4fcb5d`; the DLL
44,032 bytes, sha256
`fb8c1baf27003fd46f7614f8f2d361f3a5b538c94d9f7da42334084b1c14471f`). Its
manifest and settings differ from 1.6's by `ModVersion` alone (the same 176
files, the same 41 keys). The IL differs where the design notes
"1.6.5" records: `GetWeaponRect` gains a zoom that follows the camera's field
and makes its clamps idle-only with a new clamp to the screen's edge; the
Offset module rests the sprite off screen while Tome of Battle says the
player cannot attack; `CheckForEnvDamage` takes Tome of Battle's reach; a
`registerCustomWeapon` message lets another mod (the Addendum) name a weapon's
sheet and overrides; the FPS Models animator seams are new and not carried.
The 1.6 zip is not in the archive any more - the diff was read against the
port's own 1.6 record (the design notes's method table and `weaponWidget.js`'s IL
citations) and the 1.6.5 IL in `il/`.

## What is here

- `weapon-widget.dfmod.json` - the shipped bundle's manifest, verbatim
  (title, version 1.6, author, DFUnity 1.1.1, GUID
  `9f301f2b-298b-43d8-8f3f-c54deaa841e0`, and the 176 files it was
  built from: the one script, this settings file, the manifest, and
  173 textures).
- `modsettings.json` - the nine sections as the bundle ships them:
  Modules (nine toggles), Swings, Offset, Bob, Step, Inertia,
  TrueTextureSize, Recoil, Miscellaneous. `src/systems/modSettings.js`
  restates every key under the vendor key `weapon-widget`, section and
  name joined with a dot (`Bob.Length`), with the port's own `Enabled`
  in front.
- `Textures/` (M2-3, DIRECTIVE 42) - the 173 double-scale textures, each a
  Texture2D of the 1.6.5 bundle written as a PNG (82 of them indexed) with
  every drawn pixel the bundle's: `tools/m23WidgetPacksExtract.mjs
  weapon-widget <bundle> --write`; its check mode reads every one back
  against the bundle. See "The 173 textures" below for why they are here
  now and what the doctrine says of them.
- `il/Weapon_Widget.il.txt` (M2-3) - the 1.6.5 DLL's every method body as
  CIL (`tools/ilDump.py`), read and never run.
- This note.

## What is NOT here, and why

**The script.** The bundle carries `Weapon Widget.dll` (42,496 bytes),
a compiled assembly; the `FPSWeaponClone.cs` its manifest names is not
in the bundle. The port read the IL method by method - the record is
the design notes, a table of every method against
where it lives in `src/combat/weapon/weaponWidget.js`. The DLL itself is the
author's compiled work and is not carried.

**The 173 textures - HERE since M2-3 (2026-11-29, DIRECTIVE 42).** The
ruling below stood from WW1 to M2-3 and is kept as it was written; DIRECTIVE
42 puts the mod's textures in the tree, so they are now under `Textures/`
and `src/combat/weapon/weaponWidgetAssets.js` reads them LAST, after the
player's own attached bundle and loose PNGs (a picked copy of the mod is the
player's explicit word). They are a render of game data by the doctrine, and
the design notes is to carry the exception paragraph that
names them (DOCTRINE-1's line). The ruling as it stood: they are the classic
weapon sprites -
`WEAPON00.CIF` to `WEAPON11.CIF` and the enchanted `WEAPO101-108.CIF`
set, record 0 frame 0 (the idle pose), one per metal - repainted at
double size for the DoubleScaleTextures and Inertia modules
(`w_WEAPON04.CIF_0-0_Elven.png` and the rest). The port's doctrine
the design notes) is that A RENDER OF GAME DATA IS
GAME DATA, and a re-shaded, re-scaled sprite that keeps the original
silhouette answers yes to "did these pixels come from ARENA2?" - the
same ruling `vendor/seasons-iliac-bay/README.md` records for that mod's
repainted flats. So they reach the game the way ARENA2 does: FROM THE
PLAYER'S OWN COPY OF THE MOD, at play time, and never from this
repository. Attach the mod's `.dfmod` through the textures pick (the
Mods page), as Seasons of the Iliac Bay is attached, and
`src/combat/weapon/weaponWidgetAssets.js` reads the double-scale textures off
it by the names the mod asks for. Without the bundle the modules that
need them run as the mod runs without them: the classic frame at
double size.
