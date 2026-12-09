// @ts-check
// ER-1 (design "Horse skills"): four slots and an inherited fifth. A skill arrives rolled at a training milestone with a
// chance set by Wit, taught by a Trainer with a manual, or inherited (inheritance.js). The Amble is the gait gene's:
// natural lines have it, teachable lines learn it, the rest never (ER-0's gaitsOf reads the same name).
import { tune } from './husbandryTunables.js';
import { tune as tune0 } from './enduranceTunables.js';
import { stream } from './seedStream.js';

export const SKILLS = Object.freeze(['Amble', 'Second Wind', 'Long Stride', 'Sure Step', 'Drafting Instinct', 'Skid Stop', 'Rear', 'Hind Kick', 'Charge', 'Stand Fast', 'Self-rating']);
export const WAR_SKILLS = Object.freeze(['Rear', 'Hind Kick', 'Charge', 'Stand Fast']);
export const SOURCES = Object.freeze(['milestone', 'trainer', 'inherited']);

/** @typedef {{ skills: readonly string[], inherited?: string|null, amble?: string }} Learner */

/** Learn a skill into a slot: inherited goes to the fifth (once), the rest into the four; the Amble only on a gaited line. @param {Learner} h */
export function learnSkill(h, skill, source) {
  const same = { skills: [...h.skills], inherited: h.inherited ?? null };
  const refuse = (reason) => ({ ok: false, reason, ...same });
  if (!SKILLS.includes(skill)) return refuse('unknown-skill');
  if (!SOURCES.includes(source)) return refuse('unknown-source');
  if (h.skills.includes(skill) || h.inherited === skill) return refuse('known');
  if (skill === 'Amble' && h.amble !== 'teachable') return refuse(h.amble === 'natural' ? 'natural-gait' : 'not-gaited');
  if (source === 'inherited') {
    if (h.inherited) return refuse('fifth-slot-full');
    return { ok: true, reason: null, skills: [...h.skills], inherited: skill };
  }
  if (h.skills.length >= tune('endurance.skill.SLOTS')) return refuse('slots-full');
  return { ok: true, reason: null, skills: [...h.skills, skill], inherited: h.inherited ?? null };
}

/** Every skill the horse has, the fifth slot included. @param {Learner} h */
export const allSkills = (h) => (h.inherited ? [...h.skills, h.inherited] : [...h.skills]);

/** The milestone kilometres crossed between two totals. */
export function milestonesCrossed(beforeKm, afterKm) {
  const out = [];
  for (let i = 0; i < 4; i++) { const m = tune(`endurance.skill.MILESTONE_KM.${i}`); if (beforeKm < m && afterKm >= m) out.push(m); }
  return out;
}

/** The chance a milestone rolls a skill: ROLL_BASE + Wit x ROLL_PER_WIT, x the temperament's learning rate. */
export const milestoneChance = (wit, learnMult = 1) => Math.min(1, Math.max(0, (tune('endurance.skill.ROLL_BASE') + Math.min(100, Math.max(0, wit ?? 0)) * tune('endurance.skill.ROLL_PER_WIT')) * Math.max(0, learnMult)));

/** At a milestone the activity may teach: the first skill it teaches the horse does not have, if the seeded draw is under the chance. @param {Learner} h @param {readonly string[]} teaches */
export function milestoneRoll(h, teaches, wit, learnMult, seedKey) {
  const known = allSkills(h);
  const next = teaches.find((k) => !known.includes(k) && (k !== 'Amble' || h.amble === 'teachable'));
  if (!next) return { learned: null, ok: false, reason: 'nothing-to-teach', skills: [...h.skills], inherited: h.inherited ?? null };
  const draw = stream(seedKey, 'milestone', String(next))();
  if (draw >= milestoneChance(wit, learnMult)) return { learned: null, skills: [...h.skills], inherited: h.inherited ?? null, ok: false, reason: 'missed' };
  const r = learnSkill(h, next, 'milestone');
  return { learned: r.ok ? next : null, ...r };
}

/** A Trainer with a manual teaches a skill over TEACH_DAYS, from TEACH_TRAINER_MIN of the Trainer line. @param {Learner} h @param {{ trainerLevel?: number, manual?: boolean }} t */
export function teachSkill(h, skill, t = {}) {
  if (!t.manual) return { ok: false, reason: 'no-manual', days: 0, skills: [...h.skills], inherited: h.inherited ?? null };
  if ((t.trainerLevel ?? 0) < tune('endurance.skill.TEACH_TRAINER_MIN')) return { ok: false, reason: 'trainer-level', days: 0, skills: [...h.skills], inherited: h.inherited ?? null };
  const r = learnSkill(h, skill, 'trainer');
  return { ...r, days: r.ok ? tune('endurance.skill.TEACH_DAYS') : 0 };
}

/** What the skills change on the day. @param {readonly string[]} skills */
export function skillEffects(skills) {
  const has = (k) => skills.includes(k);
  return {
    secondWind: has('Second Wind') ? tune('endurance.skill.SECOND_WIND_REFILL') : 0,
    trotBoon: has('Long Stride') ? tune('endurance.skill.LONG_STRIDE_TROT') : 0,
    screeIgnored: has('Sure Step'),
    draftAutoM: has('Drafting Instinct') ? tune('endurance.skill.DRAFT_AUTO_M') : 0,
    brakeMult: has('Skid Stop') ? tune('endurance.skill.SKID_STOP_BRAKE') : 1,
    chargeMult: has('Charge') ? tune('endurance.skill.CHARGE_IMPACT') : 1,
    kickMult: has('Hind Kick') ? tune('endurance.skill.HIND_KICK') : 1,
    rears: has('Rear'),
    standFast: has('Stand Fast'),
    selfRatingHorsemanship: has('Self-rating') ? tune('endurance.skill.SELF_RATING_HORSEMANSHIP') : 0,
  };
}

/** Second Wind: one refill a race, when the rider calls it. @param {{ energy: number }} g */
export function useSecondWind(g, used, skills) {
  if (used || !skills.includes('Second Wind')) return { energy: g.energy, used };
  return { energy: Math.min(tune0('endurance.gauge.ENERGY_MAX'), g.energy + tune('endurance.skill.SECOND_WIND_REFILL')), used: true };
}
