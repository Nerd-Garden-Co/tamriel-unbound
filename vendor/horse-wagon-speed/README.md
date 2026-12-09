# Configurable Horse and Wagon Speed 1.0.1 - demifiend000 (its two sliders carried as dials; the manifest, settings and IL vendored)

**Configurable Horse and Wagon Speed 1.0.1** for Daggerfall Unity 1.1.1, by
**demifiend000** (shipped archive
`Configurable Horse And Wagon Speed 1358 1.0.1 2026-08-31T14-21Z RX66mwWHo.zip`,
Nexus mod 1358; GUID `48dadc8c-1724-473f-a0a1-82d3611dfa09`; the manifest's
ContactInfo is the author's e-mail, kept out of this note). The mod's own
description: "Configure horse and wagon speed up to 5.00x, with optional
vanilla speed near enemies."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What it does in the port

The mod is a Harmony postfix on `PlayerSpeedChanger.GetBaseSpeed` that
multiplies a rider's base speed by a slider (`ReadMultiplier`, IL_07df:
1..50 over ten, anything else vanilla). The port carries exactly that:
the two sliders `HorseSpeedMultiplier` and `WagonSpeedMultiplier`, names,
ranges and descriptions the mod's own, read by
`src/systems/horseWagonSpeed.js` and applied to the ride bases through
`systems/transport.js rideBaseFor` (its Rust twin
`tuo-world travel::transport::ride_base_scaled`). Under them stand the
port's own two dials, `world.travel.transport.HORSE_SPEED_MULT` and
`WAGON_SPEED_MULT` (1.0 = DFU's), in `tuo_tunables` and
`TRANSPORT_TUNABLES`.

NOT carried (MB-U, DIRECTIVE 40's "tunables only"): `NormalizeSpeedNearEnemies`
(vanilla speed while enemies are near enough to refuse a rest, polled every
`EnemyCheckIntervalSeconds`) and `ShowEnemySpeedMessages` (its two HUD lines),
and the Travel Options handshake (`isTravelActive`). They are a law, not a
dial, and stay in the IL below for a later lane.

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `Configurable Horse And Wagon Speed 1358 1.0.1 2026-08-31T14-21Z RX66mwWHo.zip` | `5a2e69fd65f410c1` |
| `configurable-horse-wagon-speed.dfmod` | `23f4782c27186118` |
| `ConfigurableHorseWagonSpeed.dll` (13,312 bytes, inside the bundle) | `08266d30dacefbc6` |

- `horse-wagon-speed.dfmod.json` - the manifest, verbatim (title, version
  1.0.1, author, DFUnity 1.1.1, the GUID, its dependencies: Harmony,
  Travel Options optional).
- `modsettings.json` - the mod's one section, verbatim.
- `il/ConfigurableHorseWagonSpeed.il.txt` - the DLL's IL, dumped with
  `tools/ilDump.py` (932 lines); read, never run.

What is NOT here: the bundle and the DLL (the IL stands for them).
