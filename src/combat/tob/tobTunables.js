// @ts-check
// M2-3 (MODS2-PLAN row M2-3; ): TOME OF BATTLE 2.1.1's numbers, off its shipped modsettings.json
// and the multipliers LoadSettings lays on them (vendor/tome-of-battle/il/Tome_of_Battle.il.txt LoadSettings rva=5c34).
// Every key here CHANGES THE GAME (reach, cleave, the off hand's terms, power, feedback), so each is a tuo_tunables row
// carried by the ruleset - never a player setting; the Rust twin declares the same keys (tuo-stages combat/tob/tunables.rs).
// The mod's presentation keys (the attack key, the power indicator's look, the ammo counter, debug) are not here.
import { isModHeld } from '../../systems/modSettings.js';

export const TOB_VENDOR = 'tome-of-battle';
export const TOB_ADDENDUM_VENDOR = 'tome-of-battle-addendum';

/** The mod's Variables section: REACH (metres) and CLEAVE per weapon, keyed by DFU template (513/514 are Roleplay &
 *  Realism: Items' Archer's Axe and Light Flail; HandToHand is the fists' row). */
export const TOB_WEAPON_STATS = Object.freeze({
  fists: Object.freeze([1.0, 100]), 113: Object.freeze([1.0, 100]), 114: Object.freeze([0.8, 150]), 116: Object.freeze([1.4, 150]), 117: Object.freeze([1.2, 200]),
  118: Object.freeze([1.6, 400]), 119: Object.freeze([1.6, 250]), 120: Object.freeze([2.0, 250]), 121: Object.freeze([1.8, 300]), 122: Object.freeze([3.0, 500]),
  123: Object.freeze([2.8, 600]), 115: Object.freeze([2.6, 250]), 124: Object.freeze([1.8, 250]), 125: Object.freeze([2.4, 250]), 126: Object.freeze([2.2, 500]),
  127: Object.freeze([1.8, 500]), 128: Object.freeze([2.6, 1000]), 513: Object.freeze([1.4, 250]), 514: Object.freeze([2.2, 150]),
});

const stats = () => {
  const out = {};
  for (const [k, [reach, cleave]] of Object.entries(TOB_WEAPON_STATS)) { out[`tob.weapon.${k}.reach`] = reach; out[`tob.weapon.${k}.cleave`] = cleave; }
  return out;
};

/** The ruleset rows: the mod's shipped defaults, in the units the law reads (LoadSettings' /100 on the dual-wield
 *  percentages, x35 on the missile speed; the rest as written). `tob.enabled` is the whole mod's switch; the port's
 *  own departure is `tob.dualWielding.enable` OFF - the shipped two-hands law (combat/twoHands/handsLaw.js, the
 *  owner's) is the default balance and the mod's off-hand terms are the ruleset's alternative. */
export const TOB_TUNABLES = Object.freeze({
  'tob.enabled': 1,
  'tob.controls.meleeMode': 0,                     // Vanilla / Hold To Attack / Movement / Speed
  'tob.hitDetection.radialDistance': 1,
  'tob.hitDetection.requireLineOfSight': 1,
  'tob.hitDetection.safeguard': 0,
  'tob.hitDetection.parriesPreventCleave': 0,
  'tob.hitDetection.perTargetSkillGain': 0,
  'tob.hitDetection.suppressBash': 0,
  'tob.hitDetection.colliderDepth': 0.5,
  'tob.hitDetection.reachMultiplier': 1.0,
  'tob.hitDetection.cleaveInterval': 1.0,
  'tob.hitDetection.startingCleaveMultiplier': 1.0,
  'tob.hitDetection.targetWeightMultiplier': 1.0,
  'tob.powerAttacks.enable': 0,
  'tob.powerAttacks.damage': 1,                    // Random Range (Vanilla) / Random Range with Scaling / Deterministic
  'tob.powerAttacks.accuracyScaling': 1,           // None / Bows Only / All Weapons
  'tob.powerAttacks.powerCeilingModifier': 1.0,
  'tob.powerAttacks.powerFloorModifier': 1.0,
  'tob.powerAttacks.gainSpeedModifier': 1.0,
  'tob.powerAttacks.maxDrawTimeModifier': 1.0,
  'tob.powerAttacks.swingCostModifier': 1.0,
  'tob.improvedArchery.mode': 0,                   // Vanilla / Global / Typed
  'tob.improvedArchery.collisionRadius': 0.4,
  'tob.improvedArchery.speed': 35.0,               // the setting's 1.0 x 35 (LoadSettings)
  'tob.improvedArchery.angleOffset': 0.0,
  'tob.improvedArchery.maxDispersion': 0.0,
  'tob.improvedArchery.gravity': 0.0,
  'tob.improvedArchery.drawZoomMagnification': 1.0,
  'tob.improvedArchery.drawZoomDuration': 1.0,
  'tob.improvedArchery.drawZoomDelay': 1.0,
  'tob.improvedArchery.drawScaling': 0,
  'tob.improvedArchery.drawScaleDuration': 1.0,
  'tob.warMagic.mode': 0,                          // Vanilla / Custom
  'tob.warMagic.touchCollisionRadius': 0.5,
  'tob.warMagic.missileSpeed': 1.0,
  'tob.warMagic.missileCollisionRadius': 0.5,
  'tob.warMagic.areaCollisionRadius': 4.0,
  'tob.warMagic.powerAttackScaling': 1,
  'tob.dualWielding.enable': 0,
  'tob.dualWielding.offhandAttackDelay': 2,        // ticks
  'tob.dualWielding.offhandAccuracy': 1.0,         // the setting's 100 / 100
  'tob.dualWielding.offhandDamage': 1.0,
  'tob.dualWielding.offhandCriticalStrikeBonusMin': -0.5,
  'tob.dualWielding.offhandCriticalStrikeBonusMax': 0.0,
  'tob.dualWielding.offhandReachEffectiveness': 0.8,
  'tob.dualWielding.offhandCleaveStrength': 0.6,
  'tob.dualWielding.offhandSwingDirection': 0,     // Same as Main / Reverse of Main / Random
  'tob.dualWielding.noUnarmedStrikeLeft': 0,
  'tob.dualWielding.poleFighting': 0,
  'tob.feedback.knockbackPlayerOnHit': 0,
  'tob.feedback.playerKnockbackScale': 1.0,
  'tob.feedback.playerKnockbackDuration': 1.0,
  'tob.feedback.pauseEnemyParries': 0,
  'tob.feedback.visibleEnemyDodges': 0,
  'tob.feedback.savingThrowKnockback': 0,
  'tob.feedback.pauseDurationScale': 1.0,
  'tob.feedback.dodgeDistanceScale': 1.0,
  'tob.feedback.knockbackScale': 1.0,
  'tob.swingTime': 0.2,                            // the combo window the .ctor fixes (swingTime)
  'tob.attackFatigue': 11,                         // DecreaseFatigue(11) at the hit frame, as DFU's own
  ...stats(),
  // THE ADDENDUM (Tome of Battle Addendum 1.0.1): its three weapons' rows - damage spans, the crossbow's reload / zoom /
  // missile, the spear's reach and cleave (x100 in LoadSettings), the cesti's
  'tob.addendum.crossbow.enabled': 1, 'tob.addendum.crossbow.damageMin': 8, 'tob.addendum.crossbow.damageMax': 24, 'tob.addendum.crossbow.reloadTime': 3.0,
  'tob.addendum.crossbow.drawZoom': 3.0, 'tob.addendum.crossbow.missileSpeed': 1.0, 'tob.addendum.crossbow.missileSpread': 0.0,
  'tob.addendum.spear.enabled': 1, 'tob.addendum.spear.damageMin': 1, 'tob.addendum.spear.damageMax': 12, 'tob.addendum.spear.reach': 5.0, 'tob.addendum.spear.cleave': 200,
  'tob.addendum.knuckles.enabled': 0, 'tob.addendum.knuckles.damageMin': 1, 'tob.addendum.knuckles.damageMax': 4, 'tob.addendum.knuckles.reach': 1.5, 'tob.addendum.knuckles.cleave': 100,
});
export const TOB_KEYS = Object.freeze(Object.keys(TOB_TUNABLES));

/** The ruleset's value for a key, else the mod's default (M2-2's shape: a law takes `tun` and reads through this). */
export const T = (tun, k) => (tun && Number.isFinite(tun[k]) ? tun[k] : TOB_TUNABLES[k]);
export const tobOn = (tun) => !isModHeld(TOB_VENDOR) && T(tun, 'tob.enabled') > 0;
