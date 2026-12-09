# Tome of Battle 2.1.1 - RedRoryOTheGlen (ported 1:1, M2-3)

**Tome of Battle 2.1.1** for Daggerfall Unity 1.1.1, by **RedRoryOTheGlen**
(Nexus mod 1118; the manifest's `ContactInfo` is the author's e-mail and is
kept out of the copy here, as `vendor/shield-widget/` keeps his). The mod's
own description: "Adds a custom attack input controller and various weapon
behaviors." Its script (`WeaponFeatures`) sits between DFU's `WeaponManager`
and the screen weapon: it owns the attack key, picks the stroke, sweeps a box
in front of the eye for everything the blow cleaves through, lets both hands
fight, charges a power attack on a held key, and answers the blow with a
dodge, a pause or a shove.

The bundle came to the port from the owner's `E:\Mods2` drop (2026-11-29,
DIRECTIVE 42, the `tuo-mods2-2026-11-29` folder, `Tome of Battle`), beside
Weapon Widget 1.6.5 and the Addendum - the three were made for each other
(Weapon Widget 1.6.5 asks this mod `getCanAttack` and `getWeaponReach`).

**Permission: granted. Nerd-Garden-Co holds the author's permission to use and implement this mod in Tamriel Unbound (owner's record 2026-11-29, DIRECTIVE 42: "permission given for all those mods"). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

- `tome-of-battle.dfmod.json` - the shipped bundle's manifest, verbatim but
  for the author's e-mail (title, version 2.1.1, author, DFUnity 1.1.1, GUID
  `a166c215-0a5a-4582-8bf3-8be8df80d5e5`, and the ten files it was built
  from: three scripts, the settings, the manifest and five textures).
- `modsettings.json` - the eight sections as the bundle ships them: Controls,
  HitDetection, PowerAttacks, ImprovedArchery, WarMagic, DualWielding,
  Feedback, Variables (the per-weapon reach and cleave). The port does NOT restate them as player
  settings: under DIRECTIVE 47 every key that changes the game is a ruleset
  row (`src/combat/tob/tobTunables.js`, `tob.*`), and the keys that are the
  player's own presentation (the attack key, the view dampen, the power
  indicator's look, the arrow trajectory and ammo counter, the debug
  messages) are not carried as rows -
  the design notes lists every key with its class.
- `Textures/` - the five inventory pictures the bundle carries
  (`112390_0-0`, `112390_1-0`, `112390_1-1`, `112390_2-0`, `112390_2-1`:
  the power indicator's bars and the ammo counter's), each a Texture2D of
  the bundle written as a PNG with every drawn pixel the bundle's -
  `tools/m23WidgetPacksExtract.mjs tome-of-battle <bundle> --write`, and its
  check mode reads them back against the bundle. They are the author's own
  art (a HUD the game never had), carried as Shield Widget's are.
- `il/Tome_of_Battle.il.txt` - the DLL's every method body as CIL
  (`tools/ilDump.py` over `Tome of Battle.dll`, 118,784 bytes, sha256
  `ab9ff946f72bc75aa03b9847ef1f70e7a7810b0a087c569aa943639962973dc2`), READ
  and never run - the record the port's laws cite by `rva`.
- This note.

## What is NOT here, and why

**The script.** The bundle carries the compiled `Tome of Battle.dll`; the
three `.cs` its manifest names (`WeaponFeatures.cs`,
`WeaponFeaturesMissile.cs`, `FPSWeaponStandalone.cs`) are not in it. The
port read the IL method by method and wrote the laws as
`src/combat/tob/*.js` - the design notes is the table of
every method against where it lives. The DLL itself is the author's compiled
work and is not carried.

**The bundle** (`Tome of Battle.dfmod`, 70,058 bytes, sha256
`898faa11a4582332e17d80b6de1eba15e4e7a6765b1e7489018da8b56a01bfbf`): not
needed at play time - nothing in it is read once the five pictures are here.

## What the port keeps and what it departs from

Every number is the mod's (`tobTunables.js` carries the shipped
`modsettings.json` value of every key, with LoadSettings' own multipliers -
the dual-wield percentages over 100, Improved Archery's speed x35 - and the
`.ctor` defaults where the json has none). Three departures, each named in
the design-notes page: `tob.dualWielding.enable` ships OFF (the port's two-hands
law, the design notes, already owns the pair; the mod's arm is
the off hand's accuracy / damage / direction / delay on top of it, held
behind the row until the owner says); the missile laws (Improved Archery,
War Magic) are recorded with their rows and not carried - the port's arrows
and spells own their flight; the power indicator and ammo counter HUD are
not carried (presentation, the player's own skin).
