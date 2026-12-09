# Skulduggery - A Thief Overhaul 1.1.1 - Ralzar (MODS2-PLAN row M2-9; DIRECTIVE 42)

**Skulduggery - A Thief Overhaul 1.1.1** for Daggerfall Unity 1.0.0, by **Ralzar** (shipped archive
`Skulduggery-217-1-1-1-1707046086.zip`, Nexus mod 217; GUID `8263c411-5630-4f5c-a73e-4df5fa46cdbb`; the manifest's
ContactInfo is `forums.dfworkshop.com`). The mod's own description: "Rebalances and improves mechanics for thief
skills." Its companion `Skulduggery Fixer 1.0` (RedRoryOTheGlen, Nexus 1196) is `vendor/skulduggery-fixer/`.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's "E:\Mods ... permissions
have been give on all mods" - E:\Mods2 is the second folder, every mod in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file below is the shipped bundle's (a Unity AssetBundle, sha256
`d082d1b4041a71f24cb3b3d7cd1360228c98e9769113550f62e7cba631726bcc`, 43,507 bytes), read with the tree's own UnityFS
reader (`tools/m29PacksExtract.mjs`) and kept byte for byte; the pictures as PNG at their own size, each read back and
compared drawn pixel for drawn pixel before it was written.

- `skulduggery.dfmod.json` - the shipped manifest, verbatim (its Files list names three `.cs` the bundle does not
  carry: the law is read off the IL).
- `ItemTemplates.json` - the five rows, verbatim: 543 Distracting Bracelet, 544 Hook and Rope, 545 Pebbles of
  Skulduggery, 546 Lockpicks, 547 Mark of the Guild (MiscItems, rarity 100 - the fence's alone).
- `Textures/` - `543_0-0.png` .. `547_0-0.png` (the five tools, 48x36) and `BLANKMENU_4.png` (the fence window's
  130x60 panel).
- `Skulduggery - A Thief Overhaul.dll` - the compiled script, byte for byte (sha256
  `56f6e41747c6239997e3b5880a4c367103fd8f70710a6482558133ec31b3880f`); read, never run.
- `il/Skulduggery_-_A_Thief_Overhaul.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- No `pack.json`: the pack door makes a player switch row for every pack and DIRECTIVE 47 forbids one for a gameplay
  mod - the switch is the ruleset's `skulduggery.enabled` row, off (src/systems/lockpick/skulduggery/skulduggeryTunables.js,
  the Rust twin's netlaw.skulduggery.enabled); the credit and the registration are this README and
  the design notes.

## What the port takes (M2-9) - behind the held `thieving-lockpick`

`src/systems/lockpick/skulduggery/` restates the IL beside the held lockpick law; every arm reads `skulduggeryOn()`, which is the pack's switch AND
the hold's `lockpickOn()`, so while the feature is held nothing of it runs:
- `skulduggeryFormulas.js` - the five FormulaHelper overrides (interior and exterior lockpicking: (Agi+Int)/2-50 +
  Luck/10-5 + Lockpicking - 4 x lock; pickpocketing: Pickpocket + (Agi+Spd)/2-50 + Luck/10-5, -30 against a class foe
  that has seen you, -5 a level; shoplifting: 100 - that + 2 x quality + the load; stealth: 2 x (units x StealthCalc
  >> 10)), StealthCalc (Luck, Agility, the armour worn, crouching +10, still +20, moving fast halves it and a failed
  Luck roll on the same tick zeroes it with a Stealth tally of -1), StealthArmor (leather / chain / plate points per
  slot, halved at Stealth 100).
- `skulduggeryBurglary.js` - the burglary counter: a closed shop (or an open one with Breaking and Entering on your
  record) hears a failed sneak each round (five lines, then five voices, then "'Guards! Guards! We're being robbed!'"
  - the crime, the guards, a magical concealment broken on a failed Luck roll); the shelf grabbed in a closed shop;
  the sneak into a dark house; the guards at the door when you leave at 100; no rest in a shop ("'Are you going to
  buy something?' asks the merchant." / "You can not rest or loiter now."); the mod's own opening-hours reading (a
  residence by daylight, House2-House6 6:00-18:00, a guild hall always).
- `skulduggeryBribe.js` - the halt by a city-watch guard in sight within 4 m: "Halt! You are under arrest for
  <crime>." and the bribe (severity by crime, 300 x severity / (Mercantile/10), the Streetwise + Luck + legal-rep roll
  against Range(10, 100) x severity), or the surrender prompt.
- `skulduggeryItems.js` - the five tools (ring / mark / bracelet / bracer / crystal slots, their equip sounds), +20
  Lockpicking / Streetwise / Pickpocket / Climbing / Stealth while worn, the fence's stock of all five.
- `skulduggeryLoot.js` - the house containers' burglary loot (gems, jewellery, religious items, books, potions,
  ingredients, clothing by the house's quality; a gold stack; a weapon or armour at 30-75% condition).
Rust twin `crates/tuo-net-law/src/lockpick/skulduggery/`, pinned off the JS dump.

Pinned as the mod has them: the "shop closing in a few minutes" escort never fires (it tests the hour against 58);
BurglaryLoot casts Range(0.3, 1.1) to an int BEFORE multiplying, so a piece's condition is 0 or its maximum; a
house container's third roll makes a Map (287) and throws it away; a bribe agreed is never paid (the gold stays);
a bribe at cost 0 shows both the "talk yourself out" and the "agreement" boxes; Pickpocketing is a severity-3 crime
beside High Treason and Loan Default.

LEFT, with reasons: the fence window (FenceWindow: Join / Talk / Buy / Sell over BLANKMENU_4) - the port has its own
fence (T1's fence-house arm; the stock law here feeds it); the Shadow Appraiser flat activations (182.25, 182.35,
186.26) - the port's static-NPC route owns the flats; the console command `add_thiefitems`.
