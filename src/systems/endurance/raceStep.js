// @ts-check
// ER-5 (design "the six gauges live in a race"): ONE kilometre of a race folded for ER-0's `ride` - the boon context
// from the pair and the leg, then every ER-1 number the ride needs (the temperament's boons and the Fighter's rival,
// the first mile, the dark, company, the skills, the body score, the legendary traits, the tying-up roll after a
// hold) and the rider's controls (Push, Settle, afoot, drafting). The hosts (ER-9) call this once a kilometre; the
// simulator and the pins call it the same way.
import { tune } from './raceTunables.js';
import { tune as tune0 } from './enduranceTunables.js';
import { gaitSpeedKmh } from './horseStats.js';
import { modifiers } from './boons.js';
import { ride, metabolic } from './gauges.js';
import { temperamentMods, boonFlags, spookChancePerKm } from './temperament.js';
import { firstMile, companyEffects, shadowSpookPerKm } from './quirks.js';
import { skillEffects } from './horseSkills.js';
import { bcsEffects } from './feeding.js';
import { legendaryEffects } from './legendary.js';
import { afterHoldTieUp } from './trainingLoad.js';
import { nightLeg } from './raceHazards.js';
import { stream } from './seedStream.js';

/** @type {readonly string[]} */
const NONE = Object.freeze([]);

/**
 * @typedef {{ stats: Record<string, number>, horseKg: number, riderKg: number, bond: number, core?: string|null, streak?: string|null, quirks?: readonly string[], skills?: readonly string[], traits?: readonly string[], bcs?: number, profile: any, lightSeat?: boolean, lightSaddle?: boolean, hoofBoots?: boolean, barding?: boolean, electrolytes?: boolean, raceMash?: boolean, freshLayoff?: boolean, shrine?: boolean, crewed?: boolean, acclimatised?: boolean, baseDone?: boolean, bonded?: boolean, shadowFixed?: boolean }} RacePair
 * @typedef {{ terrain: string, ground: string, heat_c: number, grade_deg?: number, altitude?: boolean, overcast?: boolean, downhill?: boolean, inPack?: boolean, alone?: boolean, night?: boolean, openGround?: boolean }} LegAt
 * @typedef {{ gait: string, pushS: number, settling: boolean, afoot: string|null, drafting: boolean }} RideInputs
 * @typedef {{ kmSinceStart: number, kmSinceHold: number, kmToFinish: number, gapM?: number|null, held?: boolean }} RaceWhere
 */

/** The modifiers for this kilometre: ER-0's context filled from the pair and the leg, then the ER-1 numbers folded on. @param {RacePair} p @param {LegAt} leg @param {RideInputs} inp @param {RaceWhere} w */
export function raceMods(p, leg, inp, w) {
  const quirks = p.quirks ?? NONE, skills = p.skills ?? NONE, traits = p.traits ?? NONE;
  const flags = boonFlags(p.core, p.streak, [...quirks]);
  const sk = skillEffects(skills), bcs = bcsEffects(p.bcs ?? 4.5), leg5 = legendaryEffects(traits, { bonded: p.bonded });
  const terrain = sk.screeIgnored && leg.terrain === 'scree' ? 'turf' : leg.terrain;
  const m = modifiers({
    gait: inp.gait, terrain, gradeDeg: leg.grade_deg, heatC: leg5.heatImmune ? tune0('endurance.boon.HEAT_FROM_C') : leg.heat_c, altitude: leg.altitude, overcast: leg.overcast, acclimatised: p.acclimatised,
    riderKg: p.riderKg, horseKg: p.horseKg, bond: p.bond, lazy: false, steady: false, soured: flags.soured,
    lightSeat: p.lightSeat, drafting: inp.drafting, barding: p.barding, lightSaddle: p.lightSaddle, hoofBoots: p.hoofBoots, electrolytes: p.electrolytes, raceMash: p.raceMash, freshLayoff: p.freshLayoff, shrine: p.shrine, crewed: p.crewed,
  });
  const tm = temperamentMods(p.profile, { gapM: w.gapM ?? Infinity });
  const fm = firstMile(quirks, { kmSinceStart: w.kmSinceStart, held: w.held });
  const co = companyEffects(quirks, { inPack: leg.inPack, alone: leg.alone });
  const nt = nightLeg(quirks, leg.night ?? false);
  let boons = m.boons + tm.costBoon + co.costBoon + (inp.gait === 'trot' ? sk.trotBoon : 0);
  let banes = m.banes + tm.costBane + bcs.heatBane * Math.max(0, leg.heat_c - tune0('endurance.boon.HEAT_FROM_C')) + (w.kmToFinish <= bcs.lastKm ? bcs.lastKmBane : 0) + fm.extraCostPerKm;
  let costMult = m.costMult;
  let soundMult = m.soundMult * bcs.soundMult;
  if (inp.afoot) { costMult *= inp.afoot === 'lead' ? tune('endurance.ctrl.LEAD_COST') : tune('endurance.ctrl.TAIL_COST'); soundMult *= tune('endurance.ctrl.LEAD_SOUND'); }
  let recoveryMult = m.recoveryMult * tm.recoveryMult * (inp.settling ? tune('endurance.ctrl.SETTLE_RECOVERY') : 1);
  let speedMult = fm.speedMult * nt.speedMult * (1 + tm.speedMod) * (inp.settling ? tune('endurance.ctrl.SETTLE_SPEED') : 1);
  boons = Math.max(0, boons); banes = Math.max(0, banes);
  return { ...m, costMult, boons, banes, recoveryMult, soundMult, refillMult: m.refillMult * tm.refillMult, speedMult, moraleFloor: tm.moraleFloor, energyFloor: leg5.energyFloor, reserveMult: bcs.reserveMult, spookPerKm: spookChancePerKm(p.profile, { bonded: p.bonded, courage: p.stats.courage }) + nt.spookPerKm + shadowSpookPerKm(quirks, p.shadowFixed ?? false), draftAutoM: sk.draftAutoM };
}

/** One kilometre: the gauges after it, the minutes it took, and what happened (a spook, tying-up after a hold, the Metabolic). @param {any} g @param {RacePair} p @param {LegAt} leg @param {RideInputs} inp @param {RaceWhere} w @param {string} seedKey */
export function raceKm(g, p, leg, inp, w, seedKey) {
  const mods = raceMods(p, leg, inp, w);
  const events = [];
  const s = stream('race-km', seedKey, String(w.kmSinceStart));
  const tieUp = afterHoldTieUp({ kmSinceHold: w.kmSinceHold, gait: inp.gait });
  if (tieUp > 0 && s() < tieUp) events.push('tying-up');
  if (mods.spookPerKm > 0 && s() < mods.spookPerKm) events.push('spook');
  const fear = events.includes('spook');
  const out = ride(g, { gait: inp.gait, km: 1, stats: p.stats, mods, ground: leg.ground, heatC: leg.heat_c, fear, baseDone: p.baseDone, downhill: leg.downhill, pushS: inp.pushS, floor: mods.energyFloor });
  if (mods.moraleFloor > 0 && out.morale < mods.moraleFloor) out.morale = mods.moraleFloor;
  const gait = out.spent && inp.gait !== 'walk' && !(out.energy > 0) ? 'walk' : inp.gait;
  const minutes = 60 / (gaitSpeedKmh(gait, p.stats.topSpeed) * mods.speedMult);
  if (metabolic(out, inp.pushS > 0)) events.push('metabolic');
  if (events.includes('tying-up')) events.push('pulled-up');
  return { gauges: out, minutes, events, mods };
}
