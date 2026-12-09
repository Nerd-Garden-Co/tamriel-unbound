// @ts-check
// THE GRIND BASELINE a book's time is measured against - the port's skill-advance law (advancement.js:
// one raise per 360-classic-minute pass at best, and only when the reflex-scaled tally reaches the level's cost) read
// as minutes per point; and Daggerfall's LADDER over it, the shape every other ladder (ER-6's rider lines) matches.
import { SKILLS, permanentSkillValue, setSkillRecentlyIncreased, levelUpSkillSum, SKILL_SOFT_CAP } from '../skills.js';
import { SKILL_ADVANCEMENT_MULTIPLIER, skillUsesForAdvancement } from '../advancement.js';
import { liveStat } from '../statMods.js';
import { tune } from './skillBooksTunables.js';

/** PlayerEntity.RaiseSkills' reflexes word: 0x10000 - ((reflexes - 2) << 13), the same shift the raise reads. */
export const reflexesMod = (reflexes) => 0x10000 - ((((reflexes ?? 2) | 0) - 2) << 13);

/** The uses a grinder must tally at `level` so `(uses x reflexesMod) >> 16` reaches the level's cost. */
export function rawUsesForPoint(level, skillMult, careerAdvMult, playerLevel, reflexes) {
  const needed = skillUsesForAdvancement(level, skillMult, careerAdvMult, playerLevel);
  return Math.ceil((needed * 0x10000) / reflexesMod(reflexes));
}

/** Classic minutes one point from `level` costs by grinding: at least the raise interval, else the tally at the grinder's rate. */
export function grindMinutesPerPoint(level, skillMult, careerAdvMult, playerLevel, reflexes) {
  const raw = rawUsesForPoint(level, skillMult, careerAdvMult, playerLevel, reflexes);
  const byUses = (raw / tune('skillbooks.clock.GRIND_USES_PER_CLASSIC_HOUR')) * 60;
  return Math.max(tune('skillbooks.clock.RAISE_INTERVAL_MINUTES'), byUses);
}

/** Classic minutes to real seconds at the game's own clock. */
export const classicMinutesToRealSeconds = (minutes) => (minutes * 60) / tune('skillbooks.clock.CLASSIC_MINUTES_PER_REAL_MINUTE');

/** The learner's speed off Intelligence (the owner's design: "speed of learning from skill books"), clamped. */
export function intelligenceSpeed(intelligence) {
  const f = 1 + (intelligence - tune('skillbooks.clock.INT_SPEED_PIVOT')) * tune('skillbooks.clock.INT_SPEED_PER_POINT');
  return Math.min(tune('skillbooks.clock.INT_SPEED_MAX'), Math.max(tune('skillbooks.clock.INT_SPEED_MIN'), f));
}

/**
 * @typedef {object} Ladder
 * @property {string} name
 * @property {(key: string|number) => number} levelOf
 * @property {(key: string|number, to: number) => boolean} raise        one point to `to`; false when the skill already stands there or past
 * @property {(key: string|number) => 'primary'|'major'|'minor'|'misc'} classOf
 * @property {(key: string|number) => number} maxOf
 * @property {(key: string|number, level: number) => number} grindMinutesPerPoint
 * @property {(key: string|number) => string} nameOf
 * @property {() => number} intelligence
 */

const classOfCareer = (career, id) => (career?.primarySkills?.includes(id) ? 'primary' : career?.majorSkills?.includes(id) ? 'major' : career?.minorSkills?.includes(id) ? 'minor' : 'misc');
const SKILL_KEY_NAMES = Object.freeze(Object.entries(SKILLS).reduce((a, [k, v]) => { a[v] = k; return a; }, /** @type {string[]} */ ([])));

/**
 * Daggerfall's ladder: the 35 skills over the entity's career, level and reflexes; a raise lands on the permanent
 * value with the sheet's mark and refreshes the level-up sum, as a rest's raise does.
 * @param {any} entity @returns {Ladder}
 */
export function dfLadder(entity) {
  const id = (key) => (typeof key === 'number' ? key : SKILLS[String(key)]);
  return Object.freeze({
    name: 'df',
    levelOf: (key) => permanentSkillValue(entity, id(key)),
    raise: (key, to) => {
      const i = id(key);
      if (!Array.isArray(entity.skills) || !((entity.skills[i] ?? 0) < to)) return false;
      entity.skills[i] = to;
      setSkillRecentlyIncreased(entity, i);
      if (entity.career) entity.currentLevelUpSkillSum = levelUpSkillSum(entity);
      return true;
    },
    classOf: (key) => classOfCareer(entity.career, id(key)),
    maxOf: () => SKILL_SOFT_CAP,
    grindMinutesPerPoint: (key, level) => grindMinutesPerPoint(level, SKILL_ADVANCEMENT_MULTIPLIER[id(key)], entity.career?.advancementMultiplier ?? 1, entity.level ?? 1, entity.reflexes),
    nameOf: (key) => SKILL_KEY_NAMES[id(key)] ?? String(key),
    intelligence: () => liveStat(entity, 'intelligence'),
  });
}
