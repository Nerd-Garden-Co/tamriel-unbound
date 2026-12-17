// TUO SPELLPACK — THE RECOIL: three whole seconds paralysed after a finisher lands.
//
// THE ENGINE'S OWN PARALYSIS, not a new one: the pack rides the port's Paralyze
// effect (systems/effects.js, (0,255) - duration and chance, no magnitude) onto the
// CASTER when their own finisher lands, through the landed seam
// (systems/spell/spellPower.js registerSpellLandedListener) that every host's cast
// engine already tells. The motor reads `paralyzed` itself (player/motor.js), so a
// stunned caster cannot walk, climb, swim or jump - there is no second input lane to
// keep in step, and nothing here touches the HUD.
//
// CHANCE 100 AND NO SAVE: the stun is the price, not a roll. A finisher that missed
// its target still costs the three seconds - `took` is not consulted - because the
// mana was spent when the spell left the hand (calculateCastCost runs at the cast,
// not the landing). That is the honest reading of "no matter what".
import { applySpell } from '../../effects.js';
import { registerSpellLandedListener } from '../../spell/spellPower.js';
import { healthShare } from '../../../combat/healthShare.js';
import { isFinisher } from './spellpackLaw.js';

/** The stun, in whole seconds of game time. */
export const FINISHER_STUN_SECONDS = 3;
/** A paralysing bundle aimed at oneself: rangeType 0 is CasterOnly, so no saving throw is rolled. */
export const STUN_SPELL = Object.freeze({
  name: 'Spellpack Recoil',
  element: 5,                    // magic
  rangeType: 0,                  // CasterOnly - systems/effects.js's own no-save arm
  icon: 0,
  index: -1,
  custom: true,
  effects: Object.freeze([Object.freeze({
    type: 0, subType: 255,       // Paralyze (0,255): duration and chance, no magnitude
    durationBase: FINISHER_STUN_SECONDS, durationMod: 0, durationPerLevel: 0,
    chanceBase: 100, chanceMod: 0, chancePerLevel: 0,
    magnitudeBaseLow: 0, magnitudeBaseHigh: 0,
    magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 0,
  })]),
});

/** The level a stun is cast at: the caster's own, so the duration is the record's. */
const levelOf = (caster) => {
  const n = Number(caster?.level);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 1;
};

/** Apply the recoil to the caster. Exported for the module's own test and for a host that wants its line. */
export function applyFinisherRecoil(caster) {
  if (!caster) return null;
  const sinks = { hurt: () => {}, heal: () => {}, drainFatigue: () => {}, restoreFatigue: () => {}, drainMagicka: () => {}, restoreMagicka: () => {} };
  try {
    return applySpell(STUN_SPELL, levelOf(caster), { entity: caster, health: healthShare(caster) }, sinks, Math.random, null, { bypassSavingThrows: true });
  } catch {
    return null;   // a recoil that throws is still not the cast's problem
  }
}

/**
 * Register with the one landed seam. Only a FINISHER of this pack, only a cast the
 * player let go (a peer's spell landing here is not mine to punish), and never twice
 * for one cast - the token's `recoiled` flag keeps a multi-target finisher to one
 * three-second sentence rather than one per foe it touched.
 */
export function installSpellpackStun() {
  registerSpellLandedListener('tuo-spellpack-recoil', (info) => {
    const spell = info?.spell;
    if (!isFinisher(spell)) return;
    const cast = info?.cast;
    if (cast && cast.recoiled) return;
    if (cast) cast.recoiled = true;
    applyFinisherRecoil(info?.caster ?? null);
  });
}

installSpellpackStun();
