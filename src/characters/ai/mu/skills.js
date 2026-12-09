// Monster University 1.0.0 - Skills.cs off the IL (Skills::Adjust/SetSkills/SetSkill/Gaussian). A class enemy's
// skills follow its own primary/major/minor/misc lists instead of one flat number, and a monster gets a level-scaled
// sweep of every non-magic skill. A career that cannot cast keeps its magic skills at a token value either way.
import { SKILL, SKILL_COUNT, ENTITY } from './tables.js';
import { rangeF, rangeI } from './rolls.js';

/** Spells::MagicSkills - the six schools, which only a CastsMagic career is allowed to hold. The mod adds them
 *  25, 22, 24, 27, 23, 26 into a HashSet, so only membership is law, never the order. [IL_1bb0] */
export const MAGIC_SKILLS = Object.freeze([22, 23, 24, 25, 26, 27]);
const isMagic = (skill) => MAGIC_SKILLS.includes(skill);

/** Skills::Adjust's four tiers: base value and the gain per level. [IL_0f3f] */
export const TIERS = Object.freeze({
  primary: Object.freeze({ base: 38, perLevel: 3.8 }),
  major: Object.freeze({ base: 31, perLevel: 2.5 }),
  minor: Object.freeze({ base: 27, perLevel: 2.0 }),
  misc: Object.freeze({ base: 7, perLevel: 1.0 }),
});

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Skills::Gaussian - five draws across +/-25 of the value, averaged and rounded. [IL_10b8] */
export function gaussianSkill(next, value) {
  const lo = value - 25, hi = value + 25;
  let sum = 0;
  for (let i = 0; i < 5; i++) sum += rangeF(next, lo, hi);
  return Math.round(sum / 5);
}

/** Skills::SetSkill - the tier's curve, then the magic refusal for a career that does not cast. [IL_1048] */
export function setSkill(next, { skill, base, perLevel, level, castsMagic }) {
  let v = base + level * perLevel;
  v = gaussianSkill(next, v);
  v = clamp(v, 1, 100);
  if (isMagic(skill) && !castsMagic) return rangeI(next, 1, 9);
  return Math.trunc(v);
}

/** Skills::Adjust, class half - primary 38/3.8, major 31/2.5, minor 27/2.0, misc 7/1.0, in that order. [IL_0f35] */
export function adjustClassSkills(next, { primary = [], major = [], minor = [], misc = [], level, castsMagic }) {
  const out = new Map();
  for (const [list, tier] of [[primary, TIERS.primary], [major, TIERS.major], [minor, TIERS.minor], [misc, TIERS.misc]]) {
    for (const skill of list) out.set(skill, setSkill(next, { skill, base: tier.base, perLevel: tier.perLevel, level, castsMagic }));
  }
  return out;
}

/** Skills::Adjust, monster half - every non-magic skill at 30 + Range(3,5)*level, the spoken tongue floored. [IL_0f84] */
export function adjustMonsterSkills(next, { level, languageSkill }) {
  const out = new Map();
  for (let skill = 0; skill < SKILL_COUNT; skill++) {
    if (isMagic(skill)) continue;
    let v = Math.trunc(30 + rangeF(next, 3, 5) * level);
    if (languageSkill === skill && v < 50) v = rangeI(next, 50, 101);
    if (v > 100) v = 100;
    out.set(skill, v);
  }
  return out;
}

/** Skills::Adjust - the class walk only for a class enemy that is not forced down the monster path. [IL_0f2c] */
export function adjustSkills(next, args) {
  const classWalk = args.entityType === ENTITY.EnemyClass && !args.asMonster;
  return classWalk ? adjustClassSkills(next, args) : adjustMonsterSkills(next, args);
}

export { SKILL };
