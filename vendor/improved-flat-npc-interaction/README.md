# Improved Flat NPC Interaction 1.3 - Harbinger451 (vendored for its port; the law is not in the game yet)

**Improved Flat NPC Interaction 1.3** for Daggerfall Unity, by **Harbinger451** (shipped archive
`Improved Flat NPC Interaction-1204-1-3-1775817711.zip`, Nexus mod 1204; the bundle `Mods/improved flat npc
interaction.dfmod`, GUID `709a6603-3831-4c93-bb3c-50a2d590c263`). The mod's own description (its manifest):
"Makes NPC flats more Interactable. Pick their Pockets. Rob them with Coercion. Con them with Seductive Charm. Sate Your Blood Lust if a Vampire, or Sate Your Need for Innocent Flesh if a Lycan."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods check here and tie in all mods that can
be tied into existing elements in the game already ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

| File | sha256 (first 16) | bytes |
|---|---|---|
| the bundle, `improved flat npc interaction.dfmod` (not carried) | `2e3961a979129b1d` | 10918 |
| `ImprovedFlatNPCInteraction.dfmod.json` - the manifest, verbatim | `27ab1232db2469b2` | 682 |
| `il/Improved_Flat_NPC_Interaction.il.txt` - the DLL's IL (`Improved Flat NPC Interaction.dll`, 24,064 bytes), every method, by tools/ilDump.py | `cb6798ed3a4ce3b5` | 159420 |

The bundle carries the DLL and the manifest only - MODS-PLAN row 34's "C# source 24 KB in the bundle" read the DLL's
size; no source is shipped. The DLL was read, never run, and is not carried. The `Docs/` readme is not carried.

## The port

- Law: `src/scenes/improvedFlatNpc.js`, restated 1:1 off the IL here - InitMod's 136 flat registrations (24 archives,
  radius 3.2), FlatNPCInteraction's steal/grab split and the `NoTalk` flag, FlatNPCGrab's three paths (coercion,
  a vampire's feeding, a werewolf's), FlatNPCSeduce's con, the pile every success opens (three pieces of clothing and
  one of twelve kinds on a luck roll) and TimeSkip's half hour to an hour. Its door `src/scenes/improvedFlatNpcDoor.js`
  (the switch, the activation rows, the `NoTalk` flag the block transitions and a load clear). Rust twin
  `crates/tuo-characters/src/people/flat_npc_acts.rs`, pinned by `crates/tuo-characters/tests/flat_npc_acts_pins.rs`.
- Hosts (left; the MB-F report names the lines): the custom activation registrations on the port's activate door, the
  two loot containers (the player-owned pile and the corpse dropped to the floor under the flat), the inventory window
  opened on the pile, `SpawnCityGuards`, the vampirism/lycanthropy satiation effects, and the flat hidden on a kill.
- Settings: one switch under `improved-flat-npc-interaction` in Settings (Mods) - the mod ships no settings of its own.
  Online the crimes, the legal reputation and the piles are the session's (a server row is proposed).
