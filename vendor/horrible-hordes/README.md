# Horrible Hordes 1.0.1 - Ralzar (the extra-monsters law ported off the IL; the manifest and settings vendored)

**Horrible Hordes 1.0.1** for Daggerfall Unity 1.0.0, by **Ralzar** (shipped archive
`Horrible Hordes-670-1-0-1-1708261699`, Nexus mod 670; GUID `b5a72511-cf9c-491c-97f1-ef548cb73d23`;
the manifest names no contact; it lists `daggerfall enemy expansion` as an OPTIONAL dependency).
The mod's own description: "Adds extra monsters in dungeons".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Horrible Hordes.dll` (9,728 bytes; the manifest lists `HorribleHordes.cs`, but the
bundle carries only the compiled script). On every dungeon entrance it sets a horde adjustment
by the setting (Easy +10, Normal 0, Level Scaled `max(0, 12 - level)`, Hard -10), notes where
the dungeon's NPC flats stand (TEXTURE.175-186, 195, 197, 334, 346, 357), and for every monster
standing in the dungeon rolls `Random.Range(0, 20 - adjust)`: a roll above zero on a monster
with no NPC flat within ten units adds company - a rat or a giant bat (ids 0 and 3) a quarter of
the roll in rats or bats, an orc sergeant, shaman or warlord (12, 21, 24) orcs (a shaman and a
sergeant at the high rolls, up to eight orcs), a lich or ancient lich (32, 33) skeletal warriors
(up to eight; an ancient lich adds one to four), every count lowered by `luck/10 - 5` and never
below zero, each foe stood a tenth or two of a unit in front of or behind the leader. With
Daggerfall Enemy Expansion present it also adds the expansion's ids 256 and 260 (vermin), 256
(an orc's company at a low roll), 388 and 266 (a lich's) - those arms are held with `dex`.

## What is here

- `horrible-hordes.dfmod.json` - the shipped manifest, verbatim.
- `modsettings.json` - the shipped settings, verbatim (`Difficulty.HordeAdjustment`: Easy Mode /
  Normal / Level Scaled / Hard Mode, Normal); `src/systems/modSettings.js` restates it.
- `Horrible Hordes.dll` - the compiled script, byte for byte (sha256
  `52bdb09bc4bba99148e2b38aedb2cbe8a52f84728bf8d072233aa63823d235fe`); read, never run.
- `il/Horrible_Hordes.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- `rw-palette.json` - DIRECTIVE 41: a horde anchor Raven Wright can place by hand (the same law
  runs at a placed anchor as at a rolled one).

What is NOT here: the archive. Bundle `horrible hordes.dfmod` sha256
`bf964d3203867856143edba94d7d66856c3d7d29d82a2d8d164b077c426b9e01` (6,859 bytes).

## What the port takes

The law 1:1 with its numbers as tunables: `src/systems/dungeon/horribleHordes.js` (the
adjustment, the NPC-flat veto, the roll, the three builders with the DEX arms held) with its door
`src/systems/dungeon/horribleHordesDoor.js`, pinned by `test/systems/dungeon/horribleHordes.test.js`;
Rust `crates/tuo-characters/src/dungeon/hordes.rs` replaying
`crates/tuo-characters/tests/pins/m2_hordes.json`. The dungeon host's one line (the extra
records appended to the layout's list) is in M2-2-report.md.

## Mod keys (DIRECTIVE 47, 2026-11-29)

Every key is G: `Enabled` and `Difficulty.HordeAdjustment` decide who stands in a dungeon, which the room shares. Both are ruleset rows - `hordes.enabled`, `hordes.Difficulty.HordeAdjustment` beside the law's other `hordes.*` numbers (src/systems/dungeon/horribleHordes.js; crates/tuo-characters/src/dungeon/hordes.rs) - never player settings. The pack has no row in the player's Mods pane.
