# DIAAMM2.0 Part 3 Dynamic Immersive Sprite Sounds 1.2 - Harbinger451 (the clips vendored as Ogg, the emitter host ported)

**DIAAMM2.0 Part 3 Dynamic Immersive Sprite Sounds 1.2** for Daggerfall Unity, by **Harbinger451** (shipped archive
`DIAAMM2.0 Part3 Dynamic Immersive Sprite Sounds 1194 1.2 2026-06-15T15-56Z cB22byGzw.zip`, Nexus mod 1194; loose files,
no bundle, no GUID). The mod's own description, from its readme: "Provides dynamic and adaptive sound effects to many
sprites in the game thanks to MasterRoshiHeHe's Sprite Sound Framework mod ... you'll hear fires burning, potions
boiling, chains rattling, gallows creaking, flies buzzing (around corpse piles etc), smiths hammering, crones cackling,
monks intoning, cultists chanting, summoners incanting and many more wonderous things."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all
mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).** The readme
credits its sources: MasterRoshiHEHE's Vanilla Objects and NPCs for Sprite Sound Framework ("with permission, whether
given tacitly in the mod's permissions or actively by the mod author themselves") and "freely available sound files
downloaded from Youtube, pixabay.com, freesound.org and mixkit.co".

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `DIAAMM2.0 Part3 Dynamic Immersive Sprite Sounds 1194 1.2 2026-06-15T15-56Z cB22byGzw` | `89f92c38951f52fd` |

- `Sound/SpriteSounds/<archive>_<record>.ogg` - 218 clips (33,279,079 bytes together; the shipped WAVs were
  364 MB), each the shipped recording transcoded once, wav -> Ogg Vorbis (`ffmpeg -c:a libvorbis -q:a 4`, metadata
  stripped), a format change of the same recording and nothing else - no clip was trimmed, mixed or made. Twelve of
  them are `<archive>_<record>-SnakeCharmer<Tune>.ogg` (182_36, 186_37, 357_5): the framework's pool of tunes a
  `randomize` record draws from.
- `Sound/SpriteSounds/<archive>_<record>.json` - 209 envelopes, verbatim (`isMusician, randomize, loop, volume,
  minDistance, maxDistance, rolloff`); every one loops; the three snake charmers randomize.
- `DIAAMM2.0 Part3 SpriteSounds ReadMe.txt` - the author's readme, verbatim: the list of every sound and the records
  that use it.
- `pack.json` - a `sound` pack, on by default, with `"silences"`: the five classic animal calls the mod mutes.

What is NOT here: the five silent `AnimalCat/Cow/Dog/Horse/Pig.wav` the mod drops into `Sound/` to mute the classic
calls (MB-0's rule: a switch, never files - `pack.json` `silences` names them and the table reads them as if listed);
the optional "Addendum 1 Musical Bards" file, which is not in the archive.

## The law

- MB-0's table (`src/systems/spriteSounds.js` / `crates/tuo-audio-law/src/sprite_sounds.rs`): record -> clip +
  envelope out of the `Sound/` listing; `01010_137` reads as archive 1010 record 137 (`Number`'s reading - the
  camel's `10010_137` is misnamed in the archive and is pinned as shipped).
- MB-A1's host (`src/systems/spriteEmitters.js` / `crates/tuo-audio-law/src/sprite_emitters.rs`): every placed
  billboard of a record with a clip keeps one looping positional source while the player is within the envelope's
  `maxDistance` (`minDistance` the reference distance, `logarithmic` the engine's inverse rolloff, `linear` linear);
  the source is let go with a fade once the player is past 1.5x that reach; a `randomize` record draws one of its
  `-<tune>` clips when its source starts; a `loop: false` envelope (none here) re-fires as a one-shot. With the pack
  on, the classic archive-201 animal calls (`animalAmbience.js`) are silent - the pack's own animal sounds stand.
  `isMusician` (the framework's synchronised bards) is read but not synchronised: each musician plays its own clip.

## Raven Wright (DIRECTIVE 41)

`rw-palette.json` (format `tuo-rw-palette`) lists every emitter envelope as a placeable sound emitter - 209 entries
`sprite-sounds.<archive>_<record>` (kind `sound-emitter`, titled from the readme's groups: "Bells (182_53)", "Camel
(01010_137)"...), each with its clip pool and its envelope as the settings schema - and the 218 clips the asset library
indexes. A hand-placed record (`{ placed_by: "rw", emitter: "sprite-sounds.182_53", at: [x, y, z], settings? }`) reads
through `spriteEmitters.js rwEmitterSource` / `sprite_emitters.rs rw_emitter_source` to the same source the billboard
placer hands the host, the record's `settings` over the envelope's keys through the same validation - one law, two
placers (`placed_by: billboard | rw`). The rw- runtime seam (the dungeon file's records to that door) is lane RW-MODS's
(MB-A's report, `## Shared lines`).
