# Vampire Diversity ReVamped 1.3 - Harbinger451 (the 160 faces vendored as the author drew them; the law off the DLL's IL)

**Vampire Diversity ReVamped 1.3** for Daggerfall Unity, by **Harbinger451** (shipped archive
`Vampire Diversity ReVamped-1032-1-3-1778616799.zip`, Nexus mod 1032; the bundle `Mods/vampire diversity.dfmod`, GUID
`5e29a060-1ae5-407d-992f-77e4ae0d1e38`). The mod's own description (its manifest): "Overhauls & Improves player
Vampirism. Diversifies the Vampire Faces. Removes Daylight Fast Travel Ban. Reduces Sun Damage (negate altogether by
wearing hood up). Optional Resting/Loitering Bans."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

`tools/vampireDiversityExtract.mjs` reads the bundle with the tree's own UnityFS reader and writes the manifest, the
settings and every face below (each texel encoded losslessly as PNG - 158 indexed, 2 RGBA - and read back before it is
written); run without `--write` it proves the tree carries the bundle byte for byte. The DLL (`Vampire Diversity.dll`,
12,288 bytes, sha256 `346d9acdd88b2868...`) was read as IL with `tools/ilDump.py` into `il/Vampire_Diversity.il.txt`
and is not carried; it was never run. The manifest lists three `.cs` files the bundle does NOT ship (MODS-PLAN's
"3 C#" read the manifest): the IL is the source here.

| File | sha256 (first 16) | bytes |
|---|---|---|
| the bundle, `vampire diversity.dfmod` (not carried) | `0f3503fc38458d60` | 189787 |
| `VampireDiversity.dfmod.json` - the manifest, verbatim | `231c89440a8d9d42` | 15950 |
| `modsettings.json` - the mod's settings, verbatim | `b98cf880fa9bd8c7` | 2181 |
| `il/Vampire_Diversity.il.txt` - the DLL's IL, every method | `72403a4b21f1d143` | 36733 |
| `Textures/VampiricFaces-<race 1-8>-<sex 0/1>-<head 0-9>.png` - 160 faces | - | 117678 in all |

The faces by race (the mod names them by RaceTemplate.ID and Genders: 1 Breton, 2 Redguard, 3 Nord, 4 Dark Elf, 5 High
Elf, 6 Wood Elf, 7 Khajiit, 8 Argonian; 0 male, 1 female; heads 0-9), each the classic head with fangs and red eyes:
- race 1: 20 files, 13780 bytes
- race 2: 20 files, 13073 bytes
- race 3: 20 files, 14884 bytes
- race 4: 20 files, 14282 bytes
- race 5: 20 files, 15883 bytes
- race 6: 20 files, 15897 bytes
- race 7: 20 files, 14569 bytes
- race 8: 20 files, 11214 bytes

What is NOT here: the DLL itself; the `Docs/Vampire Diversity ReadMe.txt` (quoted in part in the port's law).

## The port

- Law: `src/systems/vampireDiversity.js` (off the IL: GetCustomFilename's face name, HoodUp's cloak and robe
  variants, ModifiedSunDamage's two a round, isBloodThirsty's days of classic time, CheckStartRest/CheckFastTravel,
  ApplyVampireAdvantages' +20 stats / +30 skills, ConstantEffect's Silver to hit), its door
  `src/systems/vampireDiversityDoor.js` (the switch, the settings, the faces by name); Rust
  `crates/tuo-entity/src/effects/vampire_diversity.rs`, pinned by `crates/tuo-entity/tests/vampire_diversity_pins.rs`.
- Hosts (left; the MB-F report names the lines): the vampire head in `characters/headPortraits.js` / the HUD's
  `VAMP00I0` read under Head Style, the satiation window and the rest/loiter gates in `systems/vampirism.js` (the
  port already carries HOOD-SUN - a raised hood keeps the sun off - which this mod's sun law agrees with), the stat and
  skill mods over the port's VAMPIRE_STAT_MOD / VAMPIRE_SKILL_MOD.
- Settings: the mod's three keys under `vampire-diversity` in Settings (Mods). Online a vampire's thirst and rest are
  the session's (a server row is proposed).
