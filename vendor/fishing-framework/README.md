# Fishing Framework 1.0 - RosyTheRascal (the law ported off the IL; the manifest, settings, rows, pictures and clips vendored)

**Fishing Framework 1.0** for Daggerfall Unity 1.1.1, by **RosyTheRascal** (shipped archive
`Fishing-Framework-1224-1-0-1774154380.zip`, Nexus mod 1224; GUID `9a6d250c-3b13-4a7f-b9a9-77d291def0b4`;
the manifest's ContactInfo is "Lysandus Tomb DfU Server"). The mod's own description: "Adds basic
functionality for catching and acquiring fish from oceans and lakes."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, MODS2-PLAN.md): permission is
granted for every E:\Mods2 mod. RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

## What the mod is

One assembly, `Fishing Framework.dll` (31,744 bytes), depending on Climates & Calories (the Raw Fish it
puts on the hook is that mod's template 535). The manifest lists `FishingMod.cs` and `FishingItems.cs`
but the bundle carries neither as a text asset, so the law is read off the IL. `FishingMod` registers
three items on UselessItems2 - 9420 Old Rod, 9421 Good Rod (the IL's "premium"), 9422 Fish Bait
(stackable) - and runs the rod from `Update`: a hotkey takes the rod out when the hands are free (no
weapon drawn, no spell readied or casting, not climbing, swimming or transformed), a second key puts
one bait on the hook, the left button held charges a cast (hold seconds x 12, capped at 60; x 18 and
120 for the Good Rod) thrown along the facing and walked back in one-unit steps to the farthest point
on a water tile, the lure's billboard (`56791_0-0`) set on the terrain's height. `LureMotor` then rolls
a bite every second at `1 / max(1, (90 | 70 while reeling) - luck / 2.5)`, scaled by the distance to
the feet (0.1 at the feet to 1 at 25 units) and x3 with bait; a nibble waits two seconds for the click
that hooks it; a hooked fish runs ten units within +-90 degrees of the facing (a tug, 0.2 s, the dash,
0.5 s, the dash again), runs again every three seconds after a five-second cooldown at even odds, and
while it runs the line is tested every 0.1 s and parts one time in five; the right button reels at
three units a second (1 + strength / 50 with a fish on, costing `ceil(lerp(1.5, 0.5, strength / 100) x
dt)` fatigue a frame, "too tired" at one); the hook within two units of the feet is the catch - a Raw
Fish, and a pearl (MiscellaneousIngredients2 77) one cast in `lerp(25, 10, (luck - 1) / 99)`. The rod
wears ten on a lost fish or a tired reel - the healthiest damaged rod of the kind in hand, or any -
and one worn to ten breaks. A window on top ends the motor; a save load or a fast travel puts a cast
rod away; straying from the water or into it draws the line in.

## What is here

- `fishing-framework.dfmod.json` - the shipped manifest, verbatim.
- `modsettings.json` - the shipped settings, verbatim (`Settings`: Hotkey "Tab", Bait "O" - two text keys, P
  under DIRECTIVE 47: keybinds, the player's, as `inputActions.js` rows (reported). The mod's on/off is G - a
  ruleset row, `fishing.enabled` / `entity.fishing.enabled`, never a player switch).
- `ItemTemplates.json` - the five rows, verbatim: 9420-9422 registered at import (`src/systems/fishing/
  fishingRows.js`, `crates/tuo-entity/src/items/law_rows_mods.rs`); the two others re-price Climates &
  Calories' 535 Raw Fish (8 gold) and 536 Cooked Fish (12 gold) and are carried as data, never applied -
  the port's survival rows are an overhaul of that mod with its author's leave (`survival/items.js`).
- `Fishing Framework.dll` - the compiled script, byte for byte (sha256
  `52e5583be46832c0d47802567e69909b98ea806599bebed5c726a7461db787ba`); read, never run.
- `il/Fishing_Framework.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- `pack.json` (FISH-H2) - the pack manifest, kind `textures`, so both trees' packs tier reads archive 56791's four
  pictures (the Rust rgba tier had no other door to them); its switch is a ruleset row (`mods.fishing-framework.Enabled`,
  G) riding the law's own; `textures.named` lists the fourteen rod pictures the widget reads by name so the record door
  passes them by without a word.
- `Textures/` - the eighteen pictures, each read out of the bundle's Texture2D, written as indexed PNG
  where the picture fits one and RGBA PNG otherwise, read back and compared drawn texel for drawn texel:
  `56791_0-0` the lure (132x171) and `56791_1-0` / `2-0` / `3-0` the three item icons (29-30 square);
  `hookRodTexture`, `FishingRodTexture`, `hookPremiumTexture`, `PremiumRodTexture` (103x200, the rod idle
  and cast, old and good); `Animations/1-0..1-4` and `3-0..3-4` (103x200, the cast's five frames for each
  rod; the manifest spells them `.PNG`, lowered here).
- `Sound/` - the four clips as Ogg Vorbis with their packets untouched (`tools/lib/fsb5Vorbis.mjs`;
  the three setup headers their FSB5 banks name were added to `vendor/vorbis-fsb-setups/`): Dash (stereo
  48 kHz, 1.286 s), Reel (stereo 44.1 kHz, 0.651 s), RodCast (1.535 s), Tug (0.820 s); `sounds.json`
  carries each clip's channels, rate, samples and setup CRC.

What is NOT here: the archive's zip. Bundle sha256
`893f962d5c8610353e40dd3567a6a9ede01e27b03b38024872c2a354b7734cbd` (233,923 bytes).
`node tools/fishingFrameworkExtract.mjs "<fishing framework.dfmod>"` audits every file against the bundle.

## What the port takes

The whole law, as pure steps the host runs: `src/systems/fishing/` - `fishingWater.js` (the two water
tests over the 3x3 terrains), `fishingCast.js` (the throw, its refusals, the cast's frame schedule,
OnGUI's rectangle), `fishingMotor.js` (the lure's life), `fishingDurability.js`, `fishingCatch.js`,
`fishingUpdate.js` (Update, the release of the held button, the save/travel reset), `fishingRows.js`,
`fishingText.js`, `fishingTunables.js` (every number), `fishingInstall.js` (the shelf and the lure
archive on the texture door); pinned by `test/systems/fishing.test.js` and twinned in
`crates/tuo-entity/src/survival/fishing/` (pins `crates/tuo-entity/tests/fishing_pins.rs` over
`tests/pins/fishing.json`). The port's own join (`fishing.puddle.join`, default `beside`): where Iliac
Puddle No More swims its seven species, the water's own species comes up on the hook beside the Raw
Fish, drawn as the passive fish law draws one for the climate. The hosts (the frame, the keys, the
terrains, the first-person rod picture, the clips through the sound door, the lure's billboard) are
reported, not built: the design notes.
