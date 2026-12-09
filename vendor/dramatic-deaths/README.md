# Dramatic Deaths 1.1.5 - RedRoryOTheGlen (the knockback-then-corpse rule ported off the IL; the manifest and settings vendored)

**Dramatic Deaths 1.1.5** for Daggerfall Unity 1.1.1, by **RedRoryOTheGlen** (shipped archive
`Dramatic Deaths-984-1-1-5-1777707044`, Nexus mod 984; GUID `008d1cb7-9651-4218-a156-cc2a0d49cb01`;
the manifest names no contact). The mod's own description: "Simply makes sure enemies finish
their knockback animations before turning into a corpse".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Dramatic Deaths.dll` (11,776 bytes; the manifest lists three C# files -
`DramaticDeaths.cs`, `DramaticDeathsDelayer.cs`, `DramaticDeathsCorpseGrounder.cs` - but the
bundle carries only the compiled script). `DramaticDeaths` hangs a `DramaticDeathsDelayer` on
every spawned enemy; the delayer switches DFU's own `EnemyDeath` component off and takes the
`OnDeath` event itself: the foe's knockback is raised to at least `100 x MinimumKnockbackScale`
and its sprite put in the Hurt state; a quest foe waits (up to a hundred frames) for its quest
resource to agree it is dead; the worn equipment (slots 12-26) is unequipped, a Hit clip
(108-112) plays, the death cry (a class foe's race-and-gender PAIN3, the city watch always as
`2`; a monster its attack sound) replaces anything the foe was saying, its spell bundles are
cleared, its collider moves to the Player layer; then, each frame, the Hurt state is held and
the foe paralysed until the knockback has spent itself AND it stands on the ground (a flyer
needs no ground), when the corpse is made as DFU makes it (the kill notice, the corpse texture
by gender, the lootable marker, the quest UID, the item transfer, BodyFall at the body, every
second body mirrored, the `OnEnemyDeath` event). `DramaticDeathsCorpseGrounder` drops a body
to the floor under it (a 32-unit ray) plus half its height.

## What is here

- `dramatic-deaths.dfmod.json` - the shipped manifest, verbatim.
- `modsettings.json` - the shipped settings, verbatim (`Main.MinimumKnockbackScale`, 0-2, 1.0);
  `src/systems/modSettings.js` restates it.
- `Dramatic Deaths.dll` - the compiled script, byte for byte (sha256
  `1005d19198b6a6476e65eb4d4383813bcde63fe290dd2e50a553e15e40326d98`); read, never run.
- `il/Dramatic_Deaths.il.txt` - its IL (`tools/ilDump.py`), the port's law.

What is NOT here: the archive. Bundle `dramatic deaths.dfmod` sha256
`ed86550f7b91b14b55f08b062b2410e17425513cfe05925254feccc74a354426` (9,070 bytes).

## What the port takes

The whole delay law 1:1: `src/combat/dramaticDeaths.js` (the knockback floor, the quest wait,
the death cry table, the frame-by-frame hold, the completion, the corpse mirror cadence, the
grounder) with its door `src/combat/dramaticDeathsDoor.js`, pinned by
`test/combat/dramaticDeaths.test.js`; Rust `crates/tuo-characters/src/enemy/dramatic_death.rs`
replaying `crates/tuo-characters/tests/pins/m2_dramatic_deaths.json`. The hosts' arm (the pools
hold the corpse mint until the law says `complete`) is listed in M2-2-report.md.

## Mod keys (DIRECTIVE 47, 2026-11-29)

Every key is G: `Enabled` and `Main.MinimumKnockbackScale` change when a slain foe becomes a corpse (its loot, its body in a doorway), which every player in a room sees alike. Both are ruleset rows - `dramatic_deaths.enabled`, `dramatic_deaths.Main.MinimumKnockbackScale` (src/combat/dramaticDeathsTunables.js; crates/tuo-characters/src/enemy/dramatic_death.rs) - never player settings. The pack has no row in the player's Mods pane.
