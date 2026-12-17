// TUO SPELLPACK — THE PRICE: a finisher costs 90% of your maximum magicka.
//
// Not 90% of what you have left - 90% of the ceiling - so the spell costs the same
// whether you are full or nearly spent, and a caster with a big pool pays more in
// absolute terms for the same ruin. The rule rides the port's own cost seam
// (systems/spellcost.js registerSpellCostMod), which every player cast already runs
// through calculateCastCost, so no host needs to know this pack exists.
//
// The floor is deliberate: `Math.max(1, ...)` keeps a broken maximum (a save with a
// zero or a NaN) from making the spell free rather than merely cheap.
import { registerSpellCostMod } from '../../spellcost.js';
import { isFinisher } from './spellpackLaw.js';

/** The share of MAXIMUM magicka a finisher takes. */
export const FINISHER_MANA_SHARE = 0.9;

/** The cost of one finisher for one caster, in spell points. */
export function finisherCost(caster) {
  const max = Number(caster?.maxMagicka);
  if (!Number.isFinite(max) || max <= 0) return 1;
  return Math.max(1, Math.ceil(max * FINISHER_MANA_SHARE));
}

/** Register with the one cost seam. Idempotent; the module registers at import. */
export function installSpellpackCost() {
  registerSpellCostMod('tuo-spellpack-finisher', (caster, sp, spell) => {
    if (!isFinisher(spell)) return sp;
    return finisherCost(caster);
  });
}

installSpellpackCost();
