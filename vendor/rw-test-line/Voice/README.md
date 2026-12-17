# rw-test-line/Voice - the voice pack fixture (QV5, DIRECTIVE 30)

Three real Ogg Opus clips (48 kHz mono; `RWTL01/1013.ogg` 1.2 s of a 440 Hz tone, `RWTL01/1014.0.ogg` 0.8 s of 330 Hz,
`RWTL01/1014.1.ogg` 0.6 s of silence) encoded with libopus (opusscript 0.1.1, WASM) and muxed into Ogg per RFC 7845,
with `voice.json` in the pack contract (the design notes). The port's own test tones - no third-party
audio. The hashes are the sha1 of RWTL01's messages as the game resolves them (1014 variant 1: the marked text, `_hall_`
unexpanded). Read by test/systems/voice/*.test.js and crates/tuo-quest/tests/voice_lines_pins.rs.
