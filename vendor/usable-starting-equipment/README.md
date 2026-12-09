# Usable Starting Equipment 1.0.5 - Ralzar (the conversion law ported off the IL and bound to the opening quest line; the manifest and assembly vendored; the class starting sets as data)

**Usable Starting Equipment 1.0.5** for Daggerfall Unity 1.1.1, by **Ralzar** (shipped archive
`Usable Starting Equipment-232-1-0-5-1747577962.zip`, 7,957 bytes, sha256
`41c5ec2643f30ddaddc2010daa6a6b636e3f62e2c6d68c22a4468d80a486bab9`; Nexus mod 232; GUID
`231a003d-95c6-4ee6-99a0-ae706e9c11f1`; the manifest's ContactInfo is
`https://www.nexusmods.com/daggerfallunity/mods/232`). The mod's own description: "After character
creation, any weapons or armor that you can not use is converted to an item you can use."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Usable Starting Equipment.dll` (14,848 bytes; the manifest lists
`UsableStartingEquipment.cs`, but the bundle carries only the compiled script). On
`StartGameBehaviour.OnStartGame` it arms a flag; ten game-seconds later, unpaused, `ConvertEquipment`
lists every piece of armour and every weapon but the arrow in the player's bag and takes each in
turn. An enchanted piece only has its dye set back to its metal's. A shield goes to `ConvertShield`,
any other armour to `ConvertArmor`, a weapon to `ConvertWeapon`:

- `ConvertArmor` reads the career's forbidden armour types (leather, chain, plate) and materials
  (`DFCareer.IsArmorForbidden` / `IsMaterialForbidden`): a forbidden type steps down (plate to
  chain to leather), a forbidden plate metal steps down the metals (orcish, ebony, adamantium,
  mithril, dwarven, elven, silver, steel, iron) to the first the career allows, then chain, then
  leather; a piece with no allowed form is `ArmorNotPossible` - it leaves and one random garment of
  the character's gender takes its place (a shirt for a cuirass, trousers for greaves, shoes for
  boots, any garment otherwise). A changed piece is rebuilt: `ItemBuilder.CreateItem` +
  `ApplyArmorSettings` at the new material and variant 0, the old piece removed, the new one added
  at the back of the bag without stacking.
- `ConvertShield` steps a forbidden shield type down (tower, kite, round, buckler) and a forbidden
  metal down the same way - and then rebuilds the shield as LEATHER of its own template whenever
  either walk moved (the walk's answers are never read back: the mod's own slip, kept as read). A
  shield that cannot move and is still forbidden is `ShieldNotPossible`: it leaves and the player
  gains `Random.Range(5, 30)` gold.
- `ConvertWeapon` lets go a weapon whose skill the career forbids (`WpnNotPossible`, the same
  5..29 gold), steps a forbidden metal down to the first allowed (an iron weapon of a career that
  forbids iron is let go), and otherwise re-mints the weapon at the metal its dye names
  (`WrongWpnDyeCheck`: iron, steel, silver, elven, dwarven, mithril, adamantium, ebony, orcish,
  daedric by `DyeColors` 15..25; a dye the career may not hold, or one naming no metal, re-mints the
  weapon at its own metal). Every weapon the career may use is therefore a fresh mint at the back
  of the bag.

A console command, `convert_items`, runs the same walk on demand.

## What is here

- `usable-starting-equipment.dfmod.json` - the shipped manifest, verbatim (the bundle names it
  `UsableStartingEquipment.dfmod` inside; the archive's file is `usable starting equipment.dfmod`,
  9,286 bytes, sha256 `edfdc8fdc7ce6f5bbcfcb180cc0ed8795c65725a5dec25b6abdd26058492453d`).
- `Usable Starting Equipment.dll` - the compiled script, byte for byte (sha256
  `c96e2b0545ad50acd1519e061bf982517a36524b768db95502dd767810176948`); read, never run.
- `il/Usable_Starting_Equipment.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- `StartingSets.json` - the port's own data (DIRECTIVE 42 (a)): the eighteen classic classes'
  starting sets, AssignStartingGear's kit read through the mod's law off ARENA2's CLASS00..17.CFG by
  `tools/usableStartingSets.mjs`, the stand-in order for a kit weapon a class forbids, and the step
  each start's quest logs when it offers the set.
- `pack.json` - kind `data`, group `character`, ON by default. DIRECTIVE 47: the whole-mod switch is a G key -
  the law reads the ruleset's tunable `usableStartingEquipment.enabled` (1), never the Mods-pane row the pack door
  stands (MODSET-1 retires those).

Nothing else was in the bundle (no textures, sounds, settings or text). Written out by
`tools/usableStartingEquipmentExtract.mjs` (`--write`); without `--write` it audits the two bundle
files against the tree byte for byte.

## What the port takes

The law 1:1 (`src/systems/usableStartingEquipment/useLaw.js`: every decision above as a pure
function over a career and an item; `useConvert.js`: the walk over the bag, the rebuilt pieces,
the garments and the gold, with a receipt), pinned both ways (`test/systems/usableStartingEquipment.test.js`;
Rust `crates/tuo-entity/src/combat/usable_start/` replaying `tests/pins/usable_start.json`).

THE OWNER'S RULING (DIRECTIVE 42 (a): "give the right items in the opening quest line in the dungeon
that way each player always gets offered the correct set of equipment before leaving the dungeon
and each set of items comes with each quest"): the mod's ten-second clock after OnStartGame is not
ported. The conversion is the opening quest line's own step: `_STARTIB`'s flotsam holds a sea chest
beside the oilskin case, and the task after the find (`_kit_`, `when _found_`) runs
`offer starting equipment` (`src/systems/quest/startingEquipmentAction.js`) and logs step 3; the
commission in hand (`_STARTHD`) runs it at its start-up. Both bindings are quest text PATCHES through
the existing `questPatches.js` door (the scripts stay as written). The action converts the bag by
the mod's law and then hands over every row of the class's starting set the bag lacks
(`startingSets.js`), so the set is offered whatever the kit became; each change is said on the HUD.
The province starts are held with `start-choice` and stay as written.

One departure, named: DFU's `ItemCollection.RemoveItem` leaves a worn piece on the equip table, so a
converted piece the character wore stays drawn on the paperdoll until re-equipped; the port
unequips it first.

Online: a start's quest is every player's own (never shared), so each is offered their own set;
the server's say on the grant is a server row (M2-5-report.md).
