# Paints And Dyes 1.0.3 - Ralzar (MODS2-PLAN row M2-9; DIRECTIVE 42)

**Paints And Dyes 1.0.3** for Daggerfall Unity 1.0.0, by **Ralzar** (shipped archive
`PaintsAndDyes-240-1-0-3-1707038997.zip`, Nexus mod 240; GUID `3d530ed8-141b-4ef4-8f17-77b0dc557811`; the
manifest's ContactInfo is `forums.dfworkshop.net`). The mod's own description: "Adds paints and dyes for recoloring
armor and clothing".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's "E:\Mods ... permissions
have been give on all mods" - E:\Mods2 is the second folder, every mod in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file below is the shipped bundle's (a Unity AssetBundle, sha256
`7d6713ff6623b73fddb251fd38c91b952911dbf4325266a96474e3671fdf1118`, 29,379 bytes), read with the tree's own UnityFS
reader (`tools/m29PacksExtract.mjs` over `src/formats/unity/unityBundle.js`) and kept byte for byte; the pictures,
which the bundle holds as Texture2D, are written as PNG at their own size (indexed where the picture fits a palette),
each read back and compared drawn pixel for drawn pixel before it was written.

- `paints-and-dyes.dfmod.json` - the shipped manifest, verbatim (its Files list names three `.cs` the bundle does
  not carry: the law is read off the IL).
- `ItemTemplates.json` - the two rows, verbatim: 555 Armor Paint, 556 Clothing Dye (UselessItems2, 100 gold, 1 kg).
- `Textures/` - the 21 pictures: `555_0-0.png` (the silver paint; the bare name is what an Unchanged dye asks for)
  and nine metals `555_0-0_<Metal>.png`; `556_0-0.png` and ten colours `556_0-0_<Colour>.png`, named as the mod names
  them (DyeColors' own ToString, `DarkBrown` / `LightBrown` unspaced).
- `Paints And Dyes.dll` - the compiled script, byte for byte (sha256
  `d2464b1c5d863a7139ef2d43d4c7c861bca9c5c4e6cffd3640951f68f3407d55`); read, never run.
- `il/Paints_And_Dyes.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- No `pack.json`: the pack door makes a player switch row for every pack and DIRECTIVE 47 forbids one for a gameplay
  mod - the switch is the ruleset's `paintsDyes.enabled` row (src/systems/paintsDyes/paintsDyesTunables.js, the Rust
  twin's entity.paintsDyes.enabled); the credit and the registration are this README and the design notes.

## What the port takes (M2-9)

`src/systems/paintsDyes/` restates the IL: the two rows registered at import (paintsDyesRows.js), a paint minted with
a metal rolled 15..25 (17 and 18 both Silver) and a dye with a colour rolled 0..9, named `<Colour> Dye` / `<Metal>
Paint`; the use (paintsDyesLaw.js: refused with enemies near, a chain or plate piece for a paint, a garment for a dye,
the pot spent and the piece's dye set); the alchemist and clothier shelf draws (1..12 of each, by the shop's quality)
and the starting legs-clothes re-dye; the pictures through the texture door keyed by the dye's name. Rust twin
`crates/tuo-entity/src/items/paints_dyes/`, pinned off the JS dump.

LEFT, with reasons: the two console commands `add_paint` / `add_dye` (a developer's door; the port's console is its
own); the DFU list-picker window (the port's use ladder answers `chooseTarget` and the inventory window draws it).
