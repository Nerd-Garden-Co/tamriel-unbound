// @ts-check
// ER-4 (design "Catching"): rope from horseback (Horsemanship against the target's Handling and your own horse's
// speed), a baited trap corral, or a crew pushing a herd into a box canyon; a band stallion needs several riders.
// The risks: kicks and bites, the roped horse bolting with your rope, stallion fights, predators drawn to the noise,
// other players raiding your pen. Every law takes its roll from the caller (a seeded draw in the pins, the server's
// online) so it stays pure.
import { tune } from './wildTunables.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const skill = (v) => Math.min(100, Math.max(0, v ?? 0));

/**
 * A rope throw: in range, the chance ROPE_BASE + Horsemanship x PER_HORSEMANSHIP - the target's Handling x
 * PER_TARGET_HANDLING + my speed over its x PER_KMH_GAP. @param {{ distanceM?: number, horsemanship?: number, targetHandling?: number, myKmh?: number, targetKmh?: number, roll?: number }} r
 */
export function ropeThrow(r = {}) {
  const inRange = (r.distanceM ?? Infinity) <= tune('endurance.catch.ROPE_RANGE_M');
  const gap = (r.myKmh ?? 0) - (r.targetKmh ?? 0);
  const chance = inRange
    ? clamp01(tune('endurance.catch.ROPE_BASE') + skill(r.horsemanship) * tune('endurance.catch.ROPE_PER_HORSEMANSHIP') - skill(r.targetHandling) * tune('endurance.catch.ROPE_PER_TARGET_HANDLING') + gap * tune('endurance.catch.ROPE_PER_KMH_GAP'))
    : 0;
  return { inRange, chance, caught: inRange && (r.roll ?? 1) < chance };
}

/** Holding a roped horse: ROPE_HOLD_BASE + Strength x PER_STRENGTH; a lost hold bolts with the rope ROPE_BOLT_CHANCE of the time. @param {{ strength?: number, roll?: number, boltRoll?: number }} r */
export function ropeHold(r = {}) {
  const chance = clamp01(tune('endurance.catch.ROPE_HOLD_BASE') + skill(r.strength) * tune('endurance.catch.ROPE_HOLD_PER_STRENGTH'));
  const held = (r.roll ?? 1) < chance;
  const bolted = !held && (r.boltRoll ?? 1) < tune('endurance.catch.ROPE_BOLT_CHANCE');
  return { chance, held, bolted, ropeLost: bolted };
}

/** The pen's risks on one handling: a kick (KICK_INJURY_DAYS) or a bite (BITE_INJURY_DAYS) to the rider. @param {{ kickRoll?: number, biteRoll?: number }} r */
export function penRisks(r = {}) {
  const kicked = (r.kickRoll ?? 1) < tune('endurance.catch.KICK_CHANCE');
  const bitten = !kicked && (r.biteRoll ?? 1) < tune('endurance.catch.BITE_CHANCE');
  return { kicked, bitten, injuryDays: kicked ? tune('endurance.catch.KICK_INJURY_DAYS') : bitten ? tune('endurance.catch.BITE_INJURY_DAYS') : 0 };
}

/** Catching the band stallion: STALLION_RIDERS at least, and a fight STALLION_FIGHT_CHANCE of the time (injury to a rider's horse). @param {{ riders?: number, fightRoll?: number }} r */
export function stallionCatch(r = {}) {
  const enough = (r.riders ?? 0) >= tune('endurance.catch.STALLION_RIDERS');
  const fight = enough && (r.fightRoll ?? 1) < tune('endurance.catch.STALLION_FIGHT_CHANCE');
  return { enough, fight, refused: enough ? null : 'needs-riders' };
}

/** Noise at the catch draws predators PREDATOR_CHANCE of the time. */
export const predatorsDrawn = (roll) => (roll ?? 1) < tune('endurance.catch.PREDATOR_CHANCE');

/**
 * A baited corral, one night: CORRAL_BASE x (1 + tier x TIER_MULT) x SALT_MULT with salt; the bait is spent after
 * CORRAL_NIGHTS_MAX nights. @param {{ tier?: number, salt?: boolean, night?: number, roll?: number }} r
 */
export function corralNight(r = {}) {
  const night = Math.max(1, Math.floor(r.night ?? 1));
  const spent = night > tune('endurance.catch.CORRAL_NIGHTS_MAX');
  const tier = Math.max(0, Math.floor(r.tier ?? 0));
  const chance = spent ? 0 : clamp01(tune('endurance.catch.CORRAL_BASE') * (1 + tier * tune('endurance.catch.CORRAL_TIER_MULT')) * (r.salt ? tune('endurance.catch.CORRAL_SALT_MULT') : 1));
  return { chance, caught: !spent && (r.roll ?? 1) < chance, baitSpent: spent };
}

/** Pushing a herd into a box canyon with a crew: CANYON_BASE + riders (to CANYON_RIDERS_MAX) x PER_RIDER - the herd's size x PER_HORSE; success pens the whole herd. @param {{ riders?: number, herdSize?: number, roll?: number }} r */
export function boxCanyon(r = {}) {
  const riders = Math.min(tune('endurance.catch.CANYON_RIDERS_MAX'), Math.max(0, Math.floor(r.riders ?? 0)));
  const chance = riders > 0 ? clamp01(tune('endurance.catch.CANYON_BASE') + riders * tune('endurance.catch.CANYON_PER_RIDER') - Math.max(0, r.herdSize ?? 0) * tune('endurance.catch.CANYON_PER_HORSE')) : 0;
  return { chance, caught: riders > 0 && (r.roll ?? 1) < chance };
}

/** The pen raided overnight (online, by other players): PEN_RAID_PER_NIGHT, x PEN_GUARDED_MULT with a guard. @param {{ guarded?: boolean, roll?: number }} r */
export function penRaid(r = {}) {
  const chance = tune('endurance.catch.PEN_RAID_PER_NIGHT') * (r.guarded ? tune('endurance.catch.PEN_GUARDED_MULT') : 1);
  return { chance, raided: (r.roll ?? 1) < chance };
}
