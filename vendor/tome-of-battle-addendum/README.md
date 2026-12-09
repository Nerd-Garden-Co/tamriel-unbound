# Tome of Battle Addendum 1.0.1 - RedRoryOTheGlen & SamTheSalmon (ported 1:1, M2-3)

**Tome of Battle Addendum 1.0.1** for Daggerfall Unity 1.1.1, by
**RedRoryOTheGlen & SamTheSalmon** (the manifest's `ContactInfo` names the
DFU Lysandus' Tomb Discord server, kept). Three weapons for Tome of Battle
and Weapon Widget: the **crossbow** (template 1307, a bow class with a reload
and a draw zoom), the **spear** (1308, a two-handed polearm with the reach
and cleave of a pole), and the **cesti** (1309, "Knuckles", a hand-to-hand
weapon whose damage adds to the fists'). The bundle requires Weapon Widget
1.5.0+ and Tome of Battle 1.7.0+ (`Dependencies`).

The bundle came to the port from the owner's `E:\Mods2` drop (2026-11-29,
DIRECTIVE 42, the `tuo-mods2-2026-11-29` folder, `Tome of Battle Addendum`).

**Permission: granted. Nerd-Garden-Co holds the authors' permission to use and implement this mod in Tamriel Unbound (owner's record 2026-11-29, DIRECTIVE 42: "permission given for all those mods"). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

- `tome-of-battle-addendum.dfmod.json` - the shipped bundle's manifest,
  verbatim (version 1.0.1, GUID `6822ca28-0f8c-4bcd-9347-50ba0a2419d6`, the
  1,174 files it was built from: three scripts, the settings, the item
  templates, the manifest, 1,104 textures and 64 XML rect files).
- `modsettings.json` - the three sections as shipped (Crossbow, Spear,
  Knuckles: enabled, damage span, reach / cleave or reload / zoom / missile).
  Ruleset rows under `tob.addendum.*` (DIRECTIVE 47), never player settings.
- `ItemTemplates.json` - the three item templates the script registers
  (`src/combat/tob/tobAddendum.js` reads them as data).
- `Textures/` - the 1,104 first-person sprites: `CROSSBOW_<rec>-<frame>[_<Metal>]`,
  `SPEAR_...`, `SPEAR_MAGIC_...` (the enchanted sheet; the spear alone has
  one), `KNUCKLES_...`, each in every metal, with the `w_` double-scale idles
  Weapon Widget asks for and the inventory pictures (`112391_*` female,
  `112392_*` male, records 1 / 2 / 3). Each is a Texture2D of the bundle
  written as a PNG (1,094 of them indexed - the classic 1-bit cutout, an
  exact palette) with every drawn pixel the bundle's; the 64 `.xml` beside
  the Weapon Widget idles are the bundle's own rect records, verbatim.
  `tools/m23WidgetPacksExtract.mjs tome-of-battle-addendum <bundle> --write`
  writes them; its check mode reads every one back against the bundle. They
  are the authors' own art (weapons the game never had), carried as Shield
  Widget's and Diverse Weapons' are.
- `il/Tome_of_Battle_Addendum.il.txt` - the DLL's every method body as CIL
  (`tools/ilDump.py` over `Tome of Battle Addendum.dll`, 13,312 bytes,
  sha256 `6aab07c541e864beaf19aa825a6d433cf179f0c246237ad74b7fac308f58854a`),
  read and never run.
- This note.

## What is NOT here, and why

**The script.** The compiled DLL is the authors' work and is not carried;
the three `.cs` its manifest names are not in the bundle. The port read the
IL (`ItemCrossbow`, `ItemSpear`, `ItemKnuckles`, `WeaponFeaturesAddons`) and
wrote `src/combat/tob/tobAddendum.js`: the classes, the inventory pictures,
the damage spans, the two registrations the script sends (Weapon Widget's
`registerCustomWeapon`, Tome of Battle's `registerWeaponOverride`) and the
sprite names Weapon Widget asks for.

**The bundle** (`Tome of Battle Addendum.dfmod`, 6,299,227 bytes, sha256
`135749bb0cd72e0f2905882e4154876806e422cc2455c76a5e0809ffccb2d91d`): not
needed at play time - the sprites are here, read by
`src/combat/weapon/weaponWidgetAssets.js` after the player's own attached
bundle and loose PNGs.

The three weapons are not yet in the port's item tables or loot (the
templates are data here; the design notes "Left" names
the wiring).
