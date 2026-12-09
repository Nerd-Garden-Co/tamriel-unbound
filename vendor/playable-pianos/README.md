# Playable Pianos 1.0 - John Locke (the eight notes vendored, the click law ported)

**Playable Pianos 1.0** for Daggerfall Unity 0.15.2, by **John Locke** (shipped archive `Playable Pianos Windows
v1.0-478-1-0-1686627053.zip`, Nexus mod 478; GUID `15342dcb-cf00-42da-9964-24a3384bbd40`; the manifest's ContactInfo
is the author's e-mail, kept out of this note). The mod's own description: "Allows you to play the pianos of the world".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all
mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `Playable Pianos Windows v1.0-478-1-0-1686627053` | `564fc6f622026676` |
| the bundle, `playable pianos.dfmod` | `f1c0060cff1f5ac5` |

- `Sound/piano_0.ogg` .. `Sound/piano_7.ogg` (82,475 bytes together) - the bundle's eight AudioClips, FSB5 Vorbis
  remuxed into Ogg with the packets untouched (`tools/playablePianosExtract.mjs`, the setup header `d6e0bbd4` out of
  `vendor/vorbis-fsb-setups`); `Sound/sounds.json` lists each clip's rate, channels and sample count. Mono 48 kHz,
  0.59 - 0.77 s each.
- `PlayablePianos.dfmod.json` - the manifest, verbatim. `PlayablePianos.cs` - the shipped source, verbatim (read, never
  run); the law is ported from it. The archive carries no DLL beyond the bundle's, and nothing here is executed.
- `playable-pianos.files.json` - the extractor's record of what it wrote, with each file's sha256.

What is NOT here: nothing was left in the archive - the zip is the bundle alone.

## The law (src/systems/playablePianos.js; Rust crates/tuo-audio-law/src/piano.rs)

`PlayerActivate.RegisterCustomActivation(mod, 41120, PianoClicked)`: the model the mod calls a piano is the pipe organ
(41120, TEXTURE.092's archive), clicked within the default activation reach (3.2). One static counter for every organ in
the world, never reset: the click plays note `counter` while it is 0..7, `14 - counter` while it is 8..14, and a counter
past 14 is set to 0 first - so the scale runs 0..7, 6..0, and the bottom note sounds twice at the turn (pinned as the
mod has it). `AudioSource.clip = note; Play()` on the mod's one source cuts the note still sounding.

A DEPARTURE, recorded: the mod parks its DaggerfallAudioSource at the scene origin and never moves it (a 3D source, so
its notes faded with the player's distance from (0, 0, 0)); the port plays the note flat, where the player clicking the
organ stands.

The pack is a `sound` pack (`pack.json`), on by default; its switch is the mod-settings row the manifest declares.

## Raven Wright (DIRECTIVE 41)

`rw-palette.json` (format `tuo-rw-palette`) lists the organ as one placeable (`playable-pianos.organ`, kind
`click-sound-model`: model 41120, the eight note clips) and the clips for the asset library. A hand-placed organ is the
same model the rw- runtime places; the click is the same law (`playablePianos.js` / `piano.rs`), reached by the host's
`piano:` target over every 41120 in the room - nothing to set (the scale is the mod's). The seam is lane RW-MODS's.
