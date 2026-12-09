# Khajiit Suit Paperdoll 0.1.0 - author not named in the archive (Nexus 248) (the sixteen suit pictures vendored byte for byte, switched off)

**Khajiit Suit Paperdoll 0.1.0** for Daggerfall Unity, by an **author not named in the archive (Nexus 248)** (shipped
archive `Khajiit Suit Paperdoll-248-0-1-0-1635976349.zip`, 93,202 bytes, sha256 `53f92d3079017186...`; sixteen loose
`Textures/Img/*.png`, no bundle, no manifest, no readme and no GUID - the author's name is on the Nexus page, which this
record did not read). What it does, from its files: a black full-body suit drawn over the paperdoll body picture of
eight races, both sexes (`BODY00I0`-`BODY07I0` the men, `BODY10I0`-`BODY17I0` the women; the mod does not touch
`BODY08`/`BODY09` or the clothed `I1` sheets) - a modesty cover over Daggerfall's nude doll.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

The sixteen pictures exactly as the archive ships them (RGBA PNG, 8-bit, the men 69 px wide, the women 66 px), 90,932
bytes on disk. Nothing was decoded, resampled or re-saved: the bytes are the author's. ONE file is carried under a
corrected name: the archive spells it `BODY03I0.IMG..png` (a double dot), which the Img arm of the loose-texture door
refuses as the name of no picture (MB-0 pinned the refusal); the bytes are identical, only the name changed, and the
original name and its sha256 are recorded below so the rename is auditable.

| File | Size | Bytes | sha256 (first 16) | Note |
|---|---|---|---|---|
| `Textures/Img/BODY00I0.IMG.png` | 69x145 | 5795 | `75aff2ab31502621` | Breton man |
| `Textures/Img/BODY01I0.IMG.png` | 69x144 | 5581 | `4eea5f807d42ac85` | Redguard man |
| `Textures/Img/BODY02I0.IMG.png` | 69x148 | 5881 | `1aec79971aa2b82a` | Nord man |
| `Textures/Img/BODY03I0.IMG.png` | 69x144 | 5634 | `49483571ee70bfea` | Dark Elf man - shipped as `BODY03I0.IMG..png`, same bytes |
| `Textures/Img/BODY04I0.IMG.png` | 69x144 | 5697 | `4974fe02f599a67f` | High Elf man |
| `Textures/Img/BODY05I0.IMG.png` | 69x144 | 5804 | `95902ce33e4de39b` | Wood Elf man |
| `Textures/Img/BODY06I0.IMG.png` | 69x144 | 6225 | `99a907cfd6fc61b1` | Khajiit man |
| `Textures/Img/BODY07I0.IMG.png` | 69x144 | 6393 | `931f168040c217c2` | Argonian man |
| `Textures/Img/BODY10I0.IMG.png` | 66x143 | 5349 | `888daf2ea65bd624` | Breton woman |
| `Textures/Img/BODY11I0.IMG.png` | 66x143 | 5261 | `ba5c29849b8da424` | Redguard woman |
| `Textures/Img/BODY12I0.IMG.png` | 66x143 | 5406 | `1fbde182316e775f` | Nord woman |
| `Textures/Img/BODY13I0.IMG.png` | 66x143 | 5196 | `886b5163b1c966f0` | Dark Elf woman |
| `Textures/Img/BODY14I0.IMG.png` | 66x143 | 5315 | `4f0fb37e9fe8f9fd` | High Elf woman |
| `Textures/Img/BODY15I0.IMG.png` | 66x143 | 5410 | `898d04476ea15b09` | Wood Elf woman |
| `Textures/Img/BODY16I0.IMG.png` | 66x141 | 5810 | `956908b8ab96dd54` | Khajiit woman |
| `Textures/Img/BODY17I0.IMG.png` | 66x141 | 6175 | `2939ad35aaa66082` | Argonian woman |

## How it is read

The pack's `Textures/Img/` folder is the Img arm of the loose-texture door (MB-0: `src/systems/packDoors.js`
`packImgEntries`, Rust `crates/tuo-dfmod/src/pack_doors.rs` `img_files`): each `<NAME>.IMG.png` replaces the whole
IMG picture of that name, as DFU's TextureReplacement.TryImportImage reads a loose `StreamingAssets/Textures/Img/` file
before any mod's. The consumer is MB-W's `src/systems/packImg.js` (`packImgImage(name)`: the first pack ON that carries
the name, decoded once; the doll asks it before an attached mod's picture) wired at `src/ui/paperDoll.js` `loadImgBmp`
and the holder art; Rust `crates/tuo-assets/src/pack_img.rs` (`PackImg::picture`), the doll host line reported. Only
the nude `I0` sheet is replaced: the doll draws the suit where it would draw skin, and the clothed `I1` sheet stays
Daggerfall's. Online the picture is the player's own (cosmetic).

## Switched off, and why

`pack.json` ships `switch.default: false` (MODS-PLAN row 37: "switch off: not Daggerfall art, a cover"). The player
turns it on under Settings, Mods: Khajiit Suit Paperdoll. It is not a nudity gate - Bio-Censor and the PlayerNudity
setting keep their own law; this is a picture swap under the player's hand.

What is NOT here: nothing was left out - the archive carries the sixteen pictures and nothing else.

## Raven Wright (DIRECTIVE 41)

`rw-palette.json` (tools/mbwRwPalette.mjs, `src/systems/packRwPalette.js` imgPackPalette; test-pinned equal) lists the
sixteen pictures as `img` kits for the asset library - a screen picture is not a placed thing: the pack switched on draws
it wherever the name is asked.
