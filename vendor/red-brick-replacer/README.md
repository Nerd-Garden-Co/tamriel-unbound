# Red Brick Replacer 1.0.1 - Ralzar (the teleporter-wall marker ported off the IL; the manifest and settings vendored)

**Red Brick Replacer 1.0.1** for Daggerfall Unity 0.14.5, by **Ralzar** (shipped archive
`Red Brick Replacer-354-1-0-1-1669051943`, Nexus mod 354; GUID `d4602d6c-6a8e-4948-a930-db2d34ea4d74`;
the manifest names no contact). The mod's own description: "Lets you change the appearance of
Red Brick walls, so you can tell the difference between a wall and a teleporter."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Red Brick Replacer.dll` (7,168 bytes; the manifest lists `RedBrickReplacer.cs`,
but the bundle carries only the compiled script). On every dungeon entrance it walks every mesh
collider: a model carrying a Teleport action (flag 14) has its `TEXTURE.094 [Index=0]` material
swapped for the teleporter picture (Stars: archive 355 record 0; Lava: 356/0, animated at two
frames a second); a model carrying no action has the same material swapped for the wall picture
(Grey Bricks: 351/1; Bricked Up Exit: 354/0). Off leaves the classic red brick (94/0) on either.
Every picture is Daggerfall's own (ARENA2 TEXTURE.351/354/355/356).

## What is here

- `red-brick-replacer.dfmod.json` - the shipped manifest, verbatim.
- `modsettings.json` - the shipped settings, verbatim (`ReplaceTeleporterTexture.TeleporterTexture`
  Off / Stars / Lava, Stars; `ReplaceRedBrickTexture.WallTexture` Off / Grey Bricks / Bricked Up
  Exit, Bricked Up Exit); `src/systems/modSettings.js` restates them.
- `Red Brick Replacer.dll` - the compiled script, byte for byte (sha256
  `bb0a9c89b390349702e819105fcb416386085e5a423c9ebb782624f9d29aaca4`); read, never run.
- `il/Red_Brick_Replacer.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- `rw-palette.json` - DIRECTIVE 41: the teleporter wall marker as a placeable kit.

What is NOT here: the archive. Bundle `red brick replacer.dfmod` sha256
`8bf5a83e1bf8cde4a31a1fdcceb6443ffc6692d4e492e7c05816de4cb0b8963d` (5,721 bytes).

## What the port takes

The swap law 1:1: `src/world/dungeon/redBrickReplacer.js` (the two choices, the per-model
verdict, the key resolver over the dungeon's draw-time remap) with its door
`src/world/dungeon/redBrickReplacerDoor.js`, pinned by `test/world/dungeon/redBrickReplacer.test.js`;
Rust `crates/tuo-world/src/rdb/red_brick.rs` replaying `crates/tuo-world/tests/pins/m2_red_brick.json`.
Read as written, the mod reads `ActionFlag` off a null component on a wall with no action; the
port reads the else branch the `hasAction` local already guards (M2-2-report.md).

## Mod keys (DIRECTIVE 47, 2026-11-29)

`Enabled` is an OWNER CALL (?): the pictures change nothing a rule reads, but a marked wall tells a player where a dungeon's hidden teleporter is, and the room shares that knowledge or not. Treated as G until the owner says - the ruleset row `red_brick.enabled` (src/world/dungeon/redBrickReplacer.js; crates/tuo-world/src/rdb/red_brick.rs). P (player settings): `ReplaceTeleporterTexture.TeleporterTexture`, `ReplaceRedBrickTexture.WallTexture` - which picture, once the marker is on.
