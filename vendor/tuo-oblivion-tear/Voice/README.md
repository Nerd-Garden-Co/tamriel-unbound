# tuo-oblivion-tear/Voice - the lines to voice (DAGON-Q, DIRECTIVE 30)

No audio is shipped here. `lines.json` (format `tuo-voice-lines`, version 1) lists every message of the eight step
scripts in the voice contract's row shape (the design notes) minus what only a rendered clip can
give: `{ quest, message, variant, speaker, text, textHash }`. `text` is the message as the game folds it for the
hash (voicePack.js voiceTextOf over the MARKED tokens - macros unexpanded) and `textHash` its sha1, so the voicing
lane (Raven Wright, RW21) can render each row to `Voice/<quest>/<message>[.<variant>].ogg`, write the pack's
`voice.json` with the same hashes, and the game plays them with nothing else changed. Until then every line falls
back to text, silently (DIRECTIVE 30 V1).

Speakers: `Idrenn Saule` (the giver; her letters read in her voice), `Malric Thane`, `Vessa Dunmoor`, `narrator`
(scene panels, journal entries, rumour variants) and `player` (the ask's choices).
