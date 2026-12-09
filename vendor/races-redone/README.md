# Races Redone 1.3.7 - Ralzar (the Classic and Modern race rulesets ported off the IL; the manifest and settings vendored)

**Races Redone 1.3.7** for Daggerfall Unity 0.12.2, by **Ralzar** (shipped archive
`Races Redone-77-1-3-7-1630771202`, Nexus mod 77; GUID `4cbdb380-ff7f-4713-9f56-307d44be99f9`;
contact `https://forums.dfworkshop.net/`). The mod's own description: "Read more about the rulesets
here: https://forums.dfworkshop.net/viewtopic.php?f=12&t=3484".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Races Redone.dll` (13,824 bytes; the manifest lists `RacesRedone.cs` but the bundle
carries only the compiled script). One setting, `Features.Rules`: `Classic`, `Modern`, `Modern with
halved attribute adjustments`, `Modern without attribute adjustments` (default Modern). At
`StartGameBehaviour.OnStartGame` the mod reads the player's permanent attributes and applies the
chosen table: **Classic** is Arena's sex-split attribute table (+-10 per cell); **Modern** is
gender-neutral (+-10 / +-20, halved or zeroed by the two variants) and also SETS race-template
flags (Argonian Immune Poison + Resist Disease, Dark Elf Resist Fire, High Elf Resist Disease + Low
Tolerance to Magic/Fire/Frost/Shock, Redguard Resist Poison + Disease, Wood Elf Resist Disease),
career abilities (Khajiit Acute Hearing + Athleticism, Redguard Adrenaline Rush), a spell-point
multiplier addend (Breton +0.5, High Elf +1.0, the magicka refilled), registers a
`CalculateRacialModifiers` override (to-hit and damage both `level / N` by weapon skill and race)
and refills an Argonian's breath every frame while submerged. Every attribute over
`FormulaHelper.MaxStatValue()` is cut to it with a popup; an attribute at 0 or below shows "...which
kills you" - a popup only, nobody is killed.

## What is here

- `races-redone.dfmod.json` - the shipped manifest, verbatim (sha256 `b60682575745239e`).
- `modsettings.json` - the shipped settings, verbatim (sha256 `0a82efb4e29421bf`). Its one key is a G
  key (DIRECTIVE 47 - it changes the game), so the port carries it as two tunables rows on the ruleset,
  `races.rules.ENABLED` (1) and `races.rules.RULESET` (0 Classic, 1 Modern, 2 halved, 3 none, 4 Tamriel
  Unbound - the port's fifth option, the default), never as a player setting.
- `Races Redone.dll` - the compiled script, byte for byte (sha256
  `08e70bac8ba0f760fe9b1ff87f62fc267e55f5456e18daa3464457b315b23579`); read, never run.
- `il/Races_Redone.il.txt` - its IL (`tools/ilDump.py`), the port's law.

What is NOT here: the archive. Bundle `races redone.dfmod` sha256
`e4c562f46015ba0b10966681089d2062c121de23a6a540deedfe0384ac915598` (8,646 bytes).

## What the port takes

Both rulesets 1:1 (`src/systems/races/raceRuleSets.js`), applied once at the end of character
creation by `src/systems/races/raceRules.js` (the record rides the save; the live parts - the
template's flags, the career abilities, the magicka addend, the combat override, the breath - are
re-derived from it), the switch in `raceRulesDoor.js` off the two G rows; pinned by `test/systems/races/raceRules.test.js`;
Rust `crates/tuo-entity/src/races/rules/` replaying `crates/tuo-entity/tests/pins/races_m2_10.json`.
The Tamriel Unbound ruleset (the default; `raceTunables.js`, every number a `races.*` row) is the
port's own design over Modern - see `review/PROGRAM-2026-11-23/RACES-DESIGN.md`.
