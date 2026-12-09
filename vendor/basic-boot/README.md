# Basic Boot 1.0.1 - RedRoryOTheGlen (the kick law ported off the IL into the technique roster; the manifest and settings vendored)

**Basic Boot 1.0.1** for Daggerfall Unity 1.1.1, by **RedRoryOTheGlen** (shipped archive
`Basic Boot-1471-1-0-1-2026-11-26T05-36Z-5eAArYZZw`, Nexus mod 1471; GUID
`2ebe4963-801a-45bd-bb8b-fb44305589bb`; the manifest's ContactInfo is the author's e-mail, kept out of this note;
the bundle's manifest asset is named `foot widget.dfmod`, the mod's working title). The mod's own
description: "KICK EM IN THE SHIN, KICK EM IN THE HEAD, KICK EM AGAIN, DAT CRITTER AIN'T DEAD".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Basic Boot.dll` (38,400 bytes; the manifest lists `FPSWeaponStandalone.cs` - a
copy of DFU's FPSWeapon drawing its own atlas - and `FootWidget.cs`, but the bundle carries only
the compiled script). `FootWidget` reads its key (E) and, pressed (or held with HoldToAttack),
plays a kick on its own screen weapon in the melee (bare-hand) atlas: Straight is the StrikeUp
frames, Roundhouse StrikeDown, Side StrikeLeft, Random one of the three, Non-Repeating the cycle
Side / Roundhouse / Straight by the kick count; the picture is mirrored by the Mirror setting
(Right, Left, Random, Alternating by the count), each against the Handedness setting; a kick
within 0.2 s of the last advances the count. On the hit frame it costs 11 fatigue, a combat
voice one time in five (one in ten as a lycanthrope), and casts a quarter-unit sphere the
screen weapon's reach along the look: a creature takes an unarmed blow (`WeaponManager.WeaponDamage`
with no weapon) and a landed one tallies Hand-to-Hand; a thing with an action is bashed
(Receive 5), an action door bashed open, an exterior door bashed, static geometry thuds
(TEXTURE.380 record 2 at twice its size, twenty frames a second, three quarters of the way to the
point) with the Hit2 clip.

## What is here

- `basic-boot.dfmod.json` - the shipped manifest, verbatim.
- `modsettings.json` - the shipped settings, verbatim (`Controls.KickInput`, `Controls.HoldToAttack`,
  `Sprite.Dirty`, `Sprite.KickType`, `Sprite.Mirror`, `Sprite.ModernSwing`); `src/systems/modSettings.js`
  restates the ones the port reads (the key is the registry's `Kick` action).
- `Basic Boot.dll` - the compiled script, byte for byte (sha256
  `f4ed669d93677be6c0f4cbb507d2ed99d9ac14c4d098ce876425dab61b39be5d`); read, never run.
- `il/Basic_Boot.il.txt` - its IL (`tools/ilDump.py`), the port's law.

What is NOT here: the archive. Bundle `basic boot.dfmod` sha256
`87600eecb8fbde0c68b7a1ed17372f6d501c8378f23d689337c37413bf8f4e1c` (23,910 bytes). The kick's
pictures are Daggerfall's own melee atlas and TEXTURE.380.

## What the port takes

The kick as a BASIC technique of the roster - every fighter's, never a rolled line:
`src/combat/technique/basicBoot.js` (the roster entry, the kick plan per press, the combo
count, the cost, the voice chance, the cast, the environment outcomes, the thud record) with its
door `src/combat/technique/basicBootDoor.js`, pinned by `test/combat/technique/basicBoot.test.js`;
Rust `crates/tuo-entity/src/combat/techniques/basic_boot.rs` replaying
`crates/tuo-entity/tests/pins/m2_basic_boot.json`. The screen weapon's hit frame and the swing
on the rig are FPARM-1's files - the two lines are in M2-2-report.md.

## Mod keys (DIRECTIVE 47, 2026-11-29)

G: `Enabled` - a kick is a blow every player can land, a rule of the fight - the ruleset row `basic_boot.enabled` (src/combat/technique/basicBoot.js; crates/tuo-entity/src/combat/techniques/basic_boot.rs). P (player settings, src/systems/modSettings.js): `Controls.HoldToAttack`, `Sprite.KickType`, `Sprite.Mirror`, `Sprite.ModernSwing` - how the kick is pressed and drawn; the `Kick` binding is the player's (inputActions.js).
