# Lousy Lycans 1.0.0 - Ralzar (MODS2-PLAN row M2-9; DIRECTIVE 42)

**Lousy Lycans 1.0.0** for Daggerfall Unity 0.10.27, by **Ralzar** (shipped archive
`Lousy Lycans-125-1-0-0-1603113556.zip`, Nexus mod 125; GUID `d79e24b9-8a06-404c-b2d2-f7184e8eb7cb`; the manifest's
ContactInfo is `https://forums.dfworkshop.net/`). The mod's own description: "Fleshes out the lycanthropy mechanics."
The manifest declares a hard dependency on `realistic wagon 0.4.1`; the IL never calls into it - the one line it
touches is DFU's own `TransportManager.TransportMode = Foot` - so under DIRECTIVE 42 (h) the port's own transport
mode stands in and nothing is missing.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's "E:\Mods ... permissions
have been give on all mods" - E:\Mods2 is the second folder, every mod in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

The shipped bundle (a Unity AssetBundle, sha256 `713545fdfbd1a05594153795f4dd9fdb7b47a2d8e545a7acba8357cef7ecd601`,
11,822 bytes) read with the tree's own UnityFS reader (`tools/m29PacksExtract.mjs`), byte for byte. It carries no
picture, no sound and no C# source (the manifest lists `LousyLycans.cs`; the bundle holds the compiled script).

- `lousy-lycans.dfmod.json` - the shipped manifest, verbatim.
- `Lousy Lycans.dll` - the compiled script, byte for byte (sha256
  `5b0616e546ac941c423bb7adf0c2d10af2a2f5ef18430f6d89ee8266419f01c6`); read, never run.
- `il/Lousy_Lycans.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- No `pack.json`: the pack door makes a player switch row for every pack and DIRECTIVE 47 forbids one for a gameplay
  mod - the switch is the ruleset's `lousyLycans.enabled` row, off (src/systems/lousyLycans/lousyLycansTunables.js, the
  Rust twin's entity.lousyLycans.enabled); the credit and the registration are this README and the design notes.

## What the port takes (M2-9)

`src/systems/lousyLycans/` restates the IL over the port's own lycanthropy law (`systems/lycanthropy.js`, which
already carries the curse, the change, the urge, the moon and the cure):
- `lousyLycansBuffs.js` - WereBuffs_OnNewMagicRound: the stat deltas by strain and form (a werewolf quick, a wereboar
  strong; the human shape keeps a tenth of it), the seven beast skills, Dodging +30 in beast form, the ten tongues
  with Lockpicking, Pickpocket and Streetwise zeroed in beast form; the beast's round (magicka 0, fatigue full, on
  foot, the night-vision light); PacifyWere (werecreatures that have met a beast stand down).
- `lousyLycansMoon.js` - the waxing warnings at noon and 18:00 (FullTonight), the full-moon machine (the warning, the
  forced change, the lost day of 109,000-113,000 seconds less 20,000 by day, the waking place a pixel away or the
  dungeon's start, everyone around dead), the Hircine Ring's shield while human, no rest under a full moon.
- `lousyLycansDrop.js` - DropAllItems (the thirteen worn slots torn off, the pack dropped into a pile but quest
  items, summoned items, the Spellbook, the Small Cart and the Horse; what stays worn at half condition), the corpse
  with its clothes (DeadPersonLoot).
Rust twin `crates/tuo-entity/src/diseases/afflictions/lousy_lycans/`, pinned off the JS dump.

Pinned as the mod has them: the stat and skill mods are the mod's deltas over DFU's +40/+30 (the port's BAL6 gives
the human shape nothing, so the law answers the NET values the mod intends and the port applies them whole); the
waxing warnings name the other moon (the mod's offsets are DFU's swapped: its "Masser" test is Secunda's full
tomorrow and the reverse); DeadPersonLoot makes three garments and lays only two on the corpse; the magicka and
fatigue are reset every round in beast form.

LEFT, with reasons: the night-vision point light (range 20) is a render seam the host answers; TravelOptions'
pauseTravel / showMessage messages are the port's own travel pause (the host's); the HUD fades and the message boxes
are the host's lines over the law's words.
