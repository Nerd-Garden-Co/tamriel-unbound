// @ts-check
// ER-1 (design "Activities"): the world is the gym - a session is classified and raises the matching stats through the
// conditioning curve, spends or builds the mileage, adds to the week's load and runs the activity's own risk.
import { tune } from './husbandryTunables.js';
import { trainStats, baseDone } from './conditioning.js';
import { spendMileage } from './horseAge.js';

export const ACTIVITIES = Object.freeze(['lsd', 'hillRepeats', 'intervalSprints', 'swimming', 'desensitising', 'obstacleCourse', 'cavalryDrill', 'newBiomeRides', 'groundwork']);
const FAMILY = Object.freeze({ lsd: 'LSD', hillRepeats: 'HILL', intervalSprints: 'SPRINT', swimming: 'SWIM', desensitising: 'DESENS', obstacleCourse: 'OBSTACLE', cavalryDrill: 'CAVALRY', newBiomeRides: 'BIOME', groundwork: 'GROUND' });
const GAINS = Object.freeze({ LSD: ['stamina', 'recovery'], HILL: ['stamina', 'power'], SPRINT: ['topSpeed', 'acceleration'], SWIM: ['recovery', 'hardiness'], DESENS: ['courage'], OBSTACLE: ['handling', 'wit'], CAVALRY: ['power', 'courage', 'handling'], BIOME: ['wit'], GROUND: [] });
/** What each activity can roll at a milestone (horseSkills.js). */
export const TEACHES = Object.freeze({ lsd: Object.freeze(['Long Stride', 'Self-rating']), hillRepeats: Object.freeze(['Second Wind']), intervalSprints: Object.freeze([]), swimming: Object.freeze([]), desensitising: Object.freeze(['Stand Fast']), obstacleCourse: Object.freeze(['Sure Step', 'Skid Stop']), cavalryDrill: Object.freeze(['Charge', 'Rear', 'Hind Kick', 'Stand Fast']), newBiomeRides: Object.freeze([]), groundwork: Object.freeze([]) });
const HARD = Object.freeze(['hillRepeats', 'intervalSprints']);
const RIDDEN_KM = Object.freeze(['lsd', 'hillRepeats', 'intervalSprints', 'newBiomeRides']);

/**
 * One session. `h` = { condition, potential, mileage, ageYears }; `s` = { activity, hours, inCompany?, hr?, sessionsToday? }.
 * Answers the refusal (or null), the new condition and mileage, the load, the damage and bond and morale added, the risks and what it may teach.
 * @param {{ condition: Record<string, number>, potential: Record<string, number>, mileage: { hardKm: number, slowKm: number }, ageYears: number }} h
 * @param {{ activity: string, hours: number, inCompany?: boolean, hr?: number, sessionsToday?: number }} s
 */
export function trainSession(h, s) {
  const none = { refused: /** @type {string|null} */ (null), condition: { ...h.condition }, mileage: { ...h.mileage }, load: 0, damage: 0, bond: 0, morale: 0, risks: { fall: 0, chill: 0 }, teaches: /** @type {string[]} */ ([]) };
  if (!ACTIVITIES.includes(s.activity)) return { ...none, refused: 'unknown-activity' };
  if (!(s.hours > 0)) return { ...none, refused: 'hours' };
  if (s.activity === 'intervalSprints' && !baseDone(h.mileage)) return { ...none, refused: 'needs-base' };
  const fam = FAMILY[s.activity];
  let hours = s.hours;
  if (s.activity === 'lsd') hours = Math.min(tune('endurance.activity.LSD.HOURS_MAX'), Math.max(tune('endurance.activity.LSD.HOURS_MIN'), hours));
  const efforts = {};
  for (const k of GAINS[fam]) efforts[k] = hours * tune(`endurance.activity.${fam}.GAIN.${k}`);
  const out = { ...none, condition: trainStats(h.condition, h.potential, efforts), load: hours * tune(`endurance.activity.${fam}.EFFORT_PER_H`), teaches: [...TEACHES[s.activity]] };
  if (RIDDEN_KM.includes(s.activity)) out.mileage = spendMileage(h.mileage, hours * tune(`endurance.activity.${fam}.KMH`), h.ageYears, HARD.includes(s.activity));
  switch (s.activity) {
    case 'lsd': out.bond = hours * tune('endurance.activity.LSD.BOND_PER_H'); if (s.inCompany) out.teaches.push('Drafting Instinct'); break;
    case 'intervalSprints': out.damage = hours * tune('endurance.activity.SPRINT.DAMAGE_PER_H'); break;
    case 'swimming': out.risks.chill = (s.hr ?? 0) > tune('endurance.activity.SWIM.HOT_HR') ? tune('endurance.activity.SWIM.CHILL_RISK') : 0; break;
    case 'desensitising': if ((s.sessionsToday ?? 0) >= 1) out.morale = -tune('endurance.activity.DESENS.RUSHED_MORALE'); break;
    case 'obstacleCourse': out.risks.fall = Math.min(1, hours * tune('endurance.activity.OBSTACLE.FALL_PER_H') * (1 - tune('endurance.activity.OBSTACLE.FALL_HANDLING_DAMP') * Math.min(100, Math.max(0, h.condition.handling ?? 0)) / 100)); break;
    case 'groundwork': out.bond = hours * tune('endurance.activity.GROUND.BOND_PER_H'); out.morale = hours * tune('endurance.activity.GROUND.MORALE_PER_H'); break;
    default: break;
  }
  return out;
}

/** Whether a day's session is slow, hard or rest for the week's shape (trainingLoad.js). */
export const dayKind = (activity) => (activity == null || activity === 'turnout' ? 'rest' : HARD.includes(activity) || activity === 'cavalryDrill' ? 'hard' : 'slow');
