# Names Of Tamriel - Modern 1 - author not named in the archive (Nexus 1310) (the name banks vendored, switched off)

**Names Of Tamriel - Modern 1** for Daggerfall Unity, by an **author not named in the archive (Nexus 1310)** (shipped
archive `Names Of Tamriel - Modern 1310 1 2026-07-06T10-50Z 6ZHHo906X.rar`; one loose file, no bundle, no readme and no
GUID - the author's name is on the Nexus page, which this record did not read). What it does, from its file: replacement
name banks for every race (Breton, Redguard, Nord, Dark Elf, High Elf, Wood Elf, Khajiit, Imperial, the three monster
banks) in DFU's `NameGen.txt` format, drawn from the later games' name lists.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) |
|---|---|
| the rar, `Names Of Tamriel - Modern 1310 1 2026-07-06T10-50Z 6ZHHo906X` | `7b15bf93230c0405` |
| `Text/NameGen.txt` | `45df7d39a049e2b0` |

- `Text/NameGen.txt` - the banks (2,317,777 bytes), byte for byte, from the archive's
  `DaggerfallUnity_Data/StreamingAssets/Text/NameGen.txt`. It reads through the client's NameGen parser
  (`src/characters/nameHelper.js` parseFsJson + nameBanksOf: every one of the eleven banks, each with at least the game's
  own set count) - pinned by `test/characters/packNames.test.js`.

## Switched off, and why

`pack.json` ships `switch.default: false`. The JS reads it when on (`src/systems/packNames.js` preloads the first pack's
bank at boot, nameHelper.js's session read takes it after the language's own); the Rust client has the swap
(`tuo_characters::people::name_helper::set_pack_banks`) but its boot does not yet call `tuo_dfmod::pack_doors::
read_name_bank` on the pack - and that reader is strict JSON while this file is DFU's lenient fsJSON (a comma is
missing at line 70636; nameHelper.js parseFsJson reads past it, serde does not; pinned by
`crates/tuo-characters/tests/pack_names_pins.rs`). ONLINE the server generates every name, so the ruleset must ship the
same bank before the switch can mean anything in a room. MB-B's report lists the rows (`## Left (hard)`); until they
land, turning the switch on changes offline names only, in the JS client.
