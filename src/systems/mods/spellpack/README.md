# TUO Spellpack — our own weather, fire, earth and water

**Status: built, registered and sold - the Mages Guild's Buy Spells shelf lays the pack beside SPELLS.STD's records through `systems/mods/modLaw.js`, the packs' door. Not yet in a starting book.**

## What it is

Ten spells in TUO's own records, built on effects the port already dispatches — nothing vendored,
nothing copied:

| Spell | Element | Kind |
|---|---|---|
| Summon Storm | shock | buff (Destruction) |
| Summon Blizzard | cold | buff (Destruction + Stealth) |
| Clear Skies | magic | buff (Speed) |
| Summon Fog | poison | buff (Stealth) |
| Lightning Strike | shock | **finisher**, AOE |
| Tornado | magic | **finisher**, continuous + paralyse |
| Pyroclasm | fire | **finisher**, burn + lingering fire |
| Earthshatter | poison | **finisher**, around self, fatigue + pin |
| Maelstrom | cold | **finisher**, drown + magicka tear |
| Gale Lance | shock | **finisher**, ranged line |

## The two rules that make a finisher a finisher

1. **90% of MAXIMUM magicka** — not of what is left (`spellpackCost.js`). Registered through
   `systems/spellcost.js registerSpellCostMod`, so every player cast already obeys it.
2. **Three seconds paralysed** after it lands (`spellpackStun.js`). The engine's own Paralyze
   effect, applied to the caster through `systems/spell/spellPower.js registerSpellLandedListener`;
   `player/motor.js` reads `paralyzed` itself, so walking, climbing, swimming and jumping all stop
   with no second input lane to keep in step. The stun rolls no chance and takes no save — the
   mana is spent at the cast, so the price is paid even on a miss.

## Where it came from, and what is *not* taken

Nexus **1359** *Weathermancy* (relentlessp0sitivity) is the reference for the shape: weather-locked
casts with passive buffs and two destructive finishers. Its permissions reserve **all** assets
("You must get permission from me before you are allowed to use any of the assets"), so **no art,
text or number from it is here** — the six weather spells are TUO's own records, and fire, earth,
water and air are additions this pack makes that Weathermancy does not have.

## Wiring it up (what is left)

The seams are live at import. Two things a host still has to call:

```js
import { inscribe, vendorStock } from './systems/mods/spellpack/index.js';
inscribe(playerEntity);                    // the whole pack into a caster's book (idempotent by name)
// or, for a guild vendor:
const offered = vendorStock(playerEntity); // buffs always, finishers only to a caster with a pool
```

Still to do:

1. **The door imports this module** (`systems/mods/modLaw.js`): the Mages Guild's shelf reads `spellpackShelf`, and a kit
   may call `inscribeSpellpack`; `chargen.js` does not yet put the pack in a starting book.
2. **Icons.** Every record carries a classic icon index (3, 4, 7, 9, 10, 11, 12); a bespoke icon
   set is art work, not code.
3. **Weather gating.** Records marked `weatherOnly: true` are meant to be refused indoors. The
   flag is on the record; no host reads it yet — wire it where the cast is accepted.
4. **Balance pass.** The magnitudes are deliberately ruinous for a finisher. They have not been
   played against real foes; treat the numbers as a first cut, not a tuned set.
