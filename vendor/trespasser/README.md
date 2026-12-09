# Trespasser 1.2.1 - RedRoryOTheGlen (MODS2-PLAN row M2-9; DIRECTIVE 42)

**Trespasser 1.2.1** for Daggerfall Unity 1.1.1, by **RedRoryOTheGlen** (shipped archive
`Trespasser-1199-1-2-1-2026-06-15T11-56Z-IimmQWuCS.zip`, Nexus mod 1199; GUID `6634dc2b-5feb-4bd6-9de5-a2bc9937651f`;
the manifest's ContactInfo is the author's e-mail, kept out of this note; the bundle's manifest asset is named
`LockpickingUnlimited.dfmod`, the mod's working title). The mod's own description: "Quality-of-Life for Lockpicking
afficionados".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file below is the shipped bundle's (a Unity AssetBundle, sha256
`d55a98f82363f17922f69b9add82fbe44a7f971bb706d0dafba1a8e87b241af5`, 27,992 bytes), read with the tree's own UnityFS
reader (`tools/m29PacksExtract.mjs`) and kept byte for byte; the picture as PNG at its own size, read back and
compared drawn pixel for drawn pixel before it was written.

- `trespasser.dfmod.json` - the shipped manifest, verbatim (its Files list names `LockpickingUnlimited.cs`; the
  bundle holds the compiled script).
- `ItemTemplates.json` - the one row, verbatim: 1340 Thieves' Tools (UselessItems2, 200 gold, 5 kg, 100 hit points).
- `modsettings.json` - the shipped settings, verbatim (Reset, Dispel, Disarm, Thieves'Tools, RandomLockedDoors, Bash,
  Compatibility, Detection); `src/systems/lockpick/trespasser/trespasserSettings.js` reads its defaults.
- `Textures/112399_0-0.png` - the tools' picture, 88x31.
- `Trespasser.dll` - the compiled script, byte for byte (sha256
  `bed5004492a3f736abdd7316db5059ab4e7e038142cb2c920b8caabba4ff0f39`); read, never run.
- `il/Trespasser.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- No `pack.json`: the pack door makes a player switch row for every pack and DIRECTIVE 47 forbids one for a gameplay
  mod - the switch is the ruleset's `trespasser.enabled` row, off, and the mod's G setting keys are `trespasser.<Section>.<Key>`
  rows beside it (src/systems/lockpick/trespasser/trespasserTunables.js, the Rust twin's netlaw.trespasser.*); the credit
  and the registration are this README and the design notes.

## What the port takes (M2-9) - behind the held `thieving-lockpick`

`src/systems/lockpick/trespasser/` restates the IL beside the held lockpick law; every arm reads `trespasserOn()`
(the pack's switch AND the hold's `lockpickOn()`, skulduggeryDoor.js):
- `trespasserTools.js` - the Thieves' Tools (ring slots, equip sound 419), what counts as tools (Skulduggery's
  Lockpicks under the Compatibility setting, the Skeleton's Key on an amulet slot), the wear per lock level.
- `trespasserReset.js` - a failed pick forgotten every Interval seconds (the tools wear, the door's FailedSkillLevel
  cleared, a building's last-attempt record cleared) and the alert: the vanilla formula 33 x (100 - Stealth) / 100
  or 25 + lock + the base less half of Stealth-50 and Lockpicking-50, Stealth (and Lockpicking) tallied; heard in a
  building that is not a ship nor your own house: "You hear guards rapidly approaching...", Assault in an open shop,
  Breaking and Entering elsewhere (Attempted for a front door), the guards.
- `trespasserDispelDisarm.js` - a magical lock (20+) dispelled at Lockpicking 95: the chance off Agility,
  Intelligence, Luck and 15 a point past the requirement less the lock past 20; a trap disarmed in Steal mode: the
  chance off Lockpicking / 2 and the stats, 5..95; the tools wear 50 - chance on a failure; a failed disarm triggers
  on a Luck roll (or always).
- `trespasserDetect.js` - hidden doors (models 55000-55005), hidden switches (direct triggers that are no lever),
  traps (the eight trap flags, or a drop of index 4 on a TRP model) noticed each magic round within (Range+1) x 8 m
  in sight: the chance off Intelligence / 2, a light +20, Acute Hearing +20, lycanthropy +20, Luck; "You notice
  something peculiar..." and the highlight.
- `trespasserBash.js` - a blow on the hit frame against a door: (20 - lock) + Strength, Luck, the weapon's skill (an
  axe +10, a short blade -10, silver -10, adamantium +10) or Hand-to-Hand; the weapon's (or the gloves' or boots', or
  your own) condition pays lock x 5 (an axe or adamantium half); open on the roll; the alert by dungeon type or the
  building's quality: "Drawn by the noise, something approaches..." and a wandering foe, or the guards.
- `trespasserLocks.js` - dungeon doors locked at Range(1, 11) on a 50% roll at entry, a closed house's at Range(1,
  quality) with its people hidden; the guard count at the door (up to five less those loaded).
Rust twin `crates/tuo-net-law/src/lockpick/trespasser/`, pinned off the JS dump.

Pinned as the mod has them: a dispel chance under 0 reads 0 and tallies nothing; the disarm's AlwaysTriggerOnFail
branch triggers either way of its first test (the IL tests the flag twice).

LEFT, with reasons: the highlight itself (a material colour swap and a flash coroutine) is a render seam the host
answers; the reflection call into PlayerActivate.ActivateStaticDoor for the exterior bash is the port's own front-door
bash arm (worldModes.js PT1); the console command `givetools`; the hidden-NPC coroutine over StaticNPC objects is the
host's (the law says which doors lock and whether the flats hide).
