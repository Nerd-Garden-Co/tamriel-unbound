# Tail of Argonia 1.5.3 - RedRoryOTheGlen (the view-distance and fog rows ported off the IL; the manifest, settings and dither pictures vendored; the shaders read as reference only)

**Tail of Argonia 1.5.3** for Daggerfall Unity 1.1.1, by **RedRoryOTheGlen** (shipped archive
`Tail of Argonia-836-1-5-3-2026-11-11T02-56Z-Q6ssCEMbp`, Nexus mod 836; GUID
`15c78e47-0de6-4eb1-88df-6e2d4a10f12b`; the manifest's ContactInfo is the author's e-mail, kept out of this note).
The mod's own description: "Adds controls to lower DFU's view distance even further as well as
modify fog settings."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Tail of Argonia.dll` (46,592 bytes; the manifest lists `TailOfArgonia.cs`, nine
shaders and a cginc, but the bundle carries only the compiled script, the four dither pictures
and the compiled shaders). The view-distance module sets the camera's far clip to one of
32/64/128/256/512/1024/2048/4096 (outside, in a building, in a dungeon - three settings) and
the streaming world's terrain distance to the matching 1/1/2/2/3/3/4/4, or to an override
(5-16; the far clip then `(4 + override) x 819.2`); the fog module rebuilds WeatherManager's
seven fog settings around the far clip (linear: start/end at `far x Linear*Distance%` less
2/4/8/16/32 (4 interior, 8 dungeon) sixty-fourths of it per weather; exponential: a density from
0.1/0.05/.../0.00078 by the view index times the offset, x1 sunny, x2 overcast, x3 rainy and
snowy, x4 heavy, x1 interior, x2 dungeon - or, with the view module off, `0.001 x offset` scaled
1/2/3/3/4/2/4), colours a building's or dungeon's background and fog by its type (a table of
nineteen dungeon colours, a building's day and night colour) at a brightness, and sets the
shader's fog mode. Frame-rate targets, smooth clipping (the dithered fade the shaders do),
improved ambient light, weather particles and Y-shearing are its other modules.

## What is here

- `tail-of-argonia.dfmod.json` - the shipped manifest, verbatim.
- `modsettings.json` - the shipped settings, verbatim; `src/systems/modSettings.js` restates the
  view-distance and fog keys the port reads.
- `Tail of Argonia.dll` - the compiled script, byte for byte (sha256
  `4670dc3a816cad6978c5548835be43fba73b7dd775c6cbc5cd4354071b8a574c`); read, never run.
- `il/Tail_of_Argonia.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- `Textures/BayerDither2x2.png`, `4x4`, `8x8`, `16x16` - the bundle's four Texture2Ds (the dither
  patterns its shaders sample), written as PNG at their own size; the mod's own art, carried
  for the record and unused by the port (the shaders are read as reference, never ported).

What is NOT here: the archive, the compiled shaders (read as reference only). Bundle
`tail of argonia.dfmod` sha256 `10216d9d2394bf003caa942207e0634080f54ed9677374419b6c5170d15eef8d`
(1,011,697 bytes).

## What the port takes

The settings rows and their law: `src/world/tailOfArgonia.js` (the tables, the far clip by
context, the terrain distance, the seven fog rows, the fog colour by place) with its door
`src/world/tailOfArgoniaDoor.js`, pinned by `test/world/tailOfArgonia.test.js`; Rust
`crates/tuo-world/src/tail_of_argonia.rs` replaying `crates/tuo-world/tests/pins/m2_tail_of_argonia.json`.
The tuo-settings table lines are Shared lines in M2-2-report.md; the other modules are left.

## Mod keys (DIRECTIVE 47, 2026-11-29)

Every key is P: `Enabled`, `Modules.*`, `ViewDistance.*`, `Fog.*` - how far this one player sees and how the haze looks, the coordinator's own ruling ("fog/view-distance rows are P"); nothing a rule or another player reads. Player settings (src/systems/modSettings.js), shipped off. If the owner rules the view distance in PvP a ?, the rows move to `tail_of_argonia.*` tunables the same way the lane's other packs did.
