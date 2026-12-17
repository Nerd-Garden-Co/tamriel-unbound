# First-Person-Lighting 1.0.1 - DunnyOfPenwick (the tint law and the flare ported off the IL; its own art and sounds vendored)

**First-Person-Lighting 1.0.1** for Daggerfall Unity 1.1.0, by **DunnyOfPenwick**
(shipped archive `First-Person-Lighting-719-1-0-1-1716150401.zip`, Nexus mod 719; GUID
`891cae81-a400-48c1-b35c-da9c02c5339a`; the manifest's ContactInfo is "dfworkshop.net or
@proton.me"). The mod's own description: "Shades first person graphics (weapons, horses)
to match local lighting conditions.  Provides light-sensing utility."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions
have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `First-Person-Lighting.dll` (19,456 bytes; the manifest lists two C# files,
`FirstPersonLightingMod.cs` and `AlchemicalFlare.cs`, but the bundle carries only the compiled
script). `FirstPersonLightingMod` measures the light at the player every fifth frame - the sun
(or the sunlight manager's indirect light when a ray toward the sun is blocked) or the ambient
colour of where the player stands, plus every point and spot light within fifty units gathered
every twentieth frame, each added by `(range - distance) / range` when the player is in its cone
and no collider but a billboard stands between - and hands the result, capped at one a channel,
to `FPSWeapon.Tint` and `TransportManager.Tint`; a magically concealed player is tinted white or
the shadow tint, with an alpha that pulses while blending. The same class carries a grope light
(a short-range light in the dark), a magic light for lit weapons, and arms that drown a torch
under water and sway it with the walk (the three Options keys). `AlchemicalFlare` is a custom
item (template 1773, eight to a new stack, worth 6) that, used, leaves the stack as a `LitFlare`:
a billboard thrown twelve units a second from the camera, a coloured point light of range 8
that flickers, ramps up over three seconds and down over the last three of a 35-44 second burn,
striking once and hissing in a loop a second in.

## What is here

- `first-person-lighting.dfmod.json` - the shipped manifest, verbatim.
- `modsettings.json` - the shipped settings, verbatim (`Options`: GropeLight, ExtinguishFlames,
  MovementAffectsTorches); `src/systems/modSettings.js` restates them.
- `ItemTemplates.json` - the Alchemical Flare's row, verbatim (`src/combat/fplFlare.js` reads it).
- `First-Person-Lighting.dll` - the compiled script, byte for byte (sha256
  `0fcc6675a21cddc09bfa7af071532786575cccae5c58b573d18e9986e33ea3fc`); read, never run.
- `il/First-Person-Lighting.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- `Textures/210_1773-0.png`, `LitAlchemicalFlare.png`, `flame.png` - the bundle's three Texture2D
  objects (DXT5 32x32, DXT5 16x16, DXT1 32x32), decoded and written as PNG; the mod's own art.
- `Sound/FlareStrike.ogg`, `FlareHiss.ogg` - the two AudioClips, the bundle's FSB5 Vorbis packets
  remuxed to Ogg untouched (`tools/lib/fsb5Vorbis.mjs`, setup `d6e0bbd4`).
- `Text/textdatabase.txt` and the `[fr]`, `[pt]`, `[ru]` tables - the settings' words, verbatim.

What is NOT here: the `.flare` asset (a Unity lens-flare, no reader), the archive's zip.
Bundle sha256 `8fed4c427055801a8f8fa52c74174ca6da0a20598561b0a3772d3caa8079c1de` (22,742 bytes);
archive sha256 `3b2694a7a6125fcdabaf3eeb1bf974189dd8232fc55086497baf8bdc31bd0843` (20,084 bytes).

## What the port takes

The measurement and the tint (`src/combat/fplTint.js`; Rust `crates/tuo-render/src/fpl_tint.rs`)
and the flare item and its burn (`src/combat/fplFlare.js`; Rust `crates/tuo-render/src/fpl_flare.rs`),
pinned in `test/combat/fplTint.test.js` and `crates/tuo-render/tests/fpl_tint_pins.rs`. The grope
light, the magic light and the torch arms are the lamps lane's (the design notes).
