# vendor/event-grounds - the event-ground structures' Raven Wright palette

The port's own data for the EVENT GROUNDS (DIRECTIVE 45; MARCHES-DESIGN 8.2; MARCH-1's booking law, BAY-EVENTS' Bay grounds, MARCH-2's
march grounds), written by lane MARCH-3 (MARCHES-PLAN row MARCH-3); nothing here is a mod's and nothing here is art.

| file | lane | what |
|---|---|---|
| `rw-palette.json` | MARCH-3 | the Raven Wright palette (DIRECTIVE 41): one entry per temporary-structure WORD of `src/systems/marches/eventClear.js` `STRUCTURE_KINDS` (tent, stall, banner, fence, bonfire, podium, ring_rope, signpost), each drawn with art the tree already ships - the camp's tent (ARCH3D 41606) and fire (TEXTURE.210 record 1), the Arena of Daggerfall's ring banners (42512-42514), DECOR-A's pedestals (74091 / 74086 / 74082), the RMB Resource Pack's market stalls (`ext_city_stall001-007`), the classic arrowed signpost (TEXTURE.212 record 6) and the classic post (43733) - with its settings schema and the record the host reads; validated with the tool's `scripts/assets/validate_palette.py` |

Author: Tamriel Unbound (TUO) - the project's own; every model, flat and mesh it names keeps its own pack's permission (the Arena's and
the RMB Resource Pack's rows in the design notes; the classic records are the player's own ARENA2). The law that
reads the words: MARCH-1's `eventClear.js` (JS) and `crates/tuo-net-law/src/marches/event_clear.rs` (Rust); the grounds the words
stand on: BAY-EVENTS' `src/systems/events/bay-grounds.json` on the Bay map (live day 1) and MARCH-2's `data/marches.js` in the
tamriel-marches park (held). The tool's World tab shows both (`docs/marches-view.md` in Raven Wright) and reads this palette.
