# Killer Instincts 1.2.1 - RedRoryOTheGlen (the maneuver law - charge, leap, back dash - ported off the IL; its eight dust pictures and the manifest, settings and spell record vendored)

**Killer Instincts 1.2.1** for Daggerfall Unity 1.1.1, by **RedRoryOTheGlen** (shipped archive
`Killer Instincts-1165-1-2-1-1774063934`, Nexus mod 1165; GUID `3c4ad5fa-a85d-4768-adf7-248afa781870`;
the manifest's ContactInfo is the author's e-mail, kept out of this note; the bundle's manifest asset is still
named `dynamic enemies.dfmod`, the mod's earlier title). The mod's own description: "Makes
enemies much more dynamic by giving them new movement abilities".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Killer Instincts.dll` (40,448 bytes; the manifest lists `DynamicEnemies.cs` and
`DynamicEnemyMotor.cs`, but the bundle carries only the compiled script). `DynamicEnemies`
keeps the settings and six id tables (foes that prefer range, that may jump-attack, that may
cleave, that are slow, that never sleep, that never drown) and, with improved spellcasting on,
rewrites the spell flags of a dozen monsters; `DynamicEnemyMotor` rides every spawned enemy and
replaces `EnemyMotor.TakeAction`: with a target in sight, hostile, the melee timer spent and a
skill cooldown (`BaseCooldown + the player's reflexes +/- CooldownVariance` seconds, halved on a
miss) elapsed, a foe within `Dash.TargetDistance` melee reaches that may jump (or prefers range)
back-dashes one time in five; past `Maneuvers.MinimumDistance` reaches a grounded foe leaps
when its target is more than 15 degrees above it and charges otherwise; inside the Jump and
Charge bands it leaps (a jumper, or anyone whose target is above 15 degrees) or charges. A
maneuver freezes the sprite in its attack frame after a 0.2 s wind-up, aims at the target's
predicted position (three quarters of the way under Enhanced Combat AI), caps the run at
`MaximumDistance + MaximumRangeOffset` reaches, flies the foe at `(LiveSpeed + 150) x 0.025 x
Speed` along a straight line (a leap and a dash on a triangle arc `|dy| + 1` high), stops it
against a non-trigger collider, puffs dust (TEXTURE.112398, the mod's own eight frames) every
`Particles.ChargeInterval`, strikes with the foe's ordinary melee blow when it comes within
melee reach, and sets it back on the ground. Movement overrides (a ranged foe backing off, a
flyer rising over its target), the cleave, the extra spellcasting (the Combat Chameleon spell
record, index 1000), sleep and drowning are the mod's other modules.

## What is here

- `killer-instincts.dfmod.json` - the shipped manifest, verbatim.
- `modsettings.json` - the shipped settings, verbatim; `src/systems/modSettings.js` restates the
  keys the port reads.
- `SpellRecords.json` - the shipped `SpellRecords` text asset (the `!Combat Chameleon` spell),
  verbatim; carried, not yet read (the spellcasting module is left).
- `Killer Instincts.dll` - the compiled script, byte for byte (sha256
  `32cfbf7c61cb06bb7d2a99f233d55ab515ca3274d544d42466b32f6ca0e1b407`); read, never run.
- `il/Killer_Instincts.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- `Textures/112398_0-0.png` .. `112398_0-7.png` - the bundle's eight Texture2Ds (52x41 RGBA32,
  the dust puff's frames), written as PNG at their own size; the mod's own art.

What is NOT here: the archive. Bundle `killer instincts.dfmod` sha256
`5680cf61a586549486f2140ddf98107ebfb0c5d0274a598f790d448f4560bcb9` (33,436 bytes).

## What the port takes

The maneuver law: `src/characters/enemy/killerInstincts.js` (the tables, the settings, the
decision, the skill cooldown, the three flights frame by frame over a probe, the dust record)
with its door `src/characters/enemy/killerInstinctsDoor.js`, pinned by
`test/characters/enemy/killerInstincts.test.js`; Rust
`crates/tuo-characters/src/enemy/killer_instincts/` replaying
`crates/tuo-characters/tests/pins/m2_killer_instincts.json`. The movement overrides, cleave,
spellcasting, sleep and drowning modules are listed as left in M2-2-report.md.

## Mod keys (DIRECTIVE 47, 2026-11-29)

G (ruleset rows `killer_instincts.<Section>.<Key>` plus `killer_instincts.enabled`, src/characters/enemy/killerInstinctsTunables.js; crates/tuo-characters/src/enemy/killer_instincts/tables.rs): `Enabled`, `Skills.*`, `Maneuvers.*`, `MovementOverrides.*`, `Charge.*`, `Jump.*`, `Dash.*` - which foes charge, leap and dash, how far and how fast, and how a ranged foe or a flyer keeps its distance change a fight for everyone. P (player settings, src/systems/modSettings.js): `Particles.Enable`, `Particles.ChargeInterval` - the dust is drawn, never felt. The sections not ported (Spellcasting, Cleave, Sleep, Drown) are G when they land.
