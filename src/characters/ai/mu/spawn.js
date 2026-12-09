// Monster University 1.0.0 - MonsterUniversityMod::AdjustEnemy and the three halves beside it, off the IL: the order
// the passes run in when an enemy is born, which monsters get the equipment pass, the class caster's magicka, the
// career tolerances a bloodless or undead thing is granted, and the two class rows the mod repaints at start so a
// Sorcerer and a Bard have a sprite that can cast.
import { adjustStats } from './stats.js';
import { adjustSkills } from './skills.js';
import { adjustEquipment } from './equipment.js';
import { adjustSpells } from './spells.js';
import { muStream } from './rolls.js';
import { SKILL_COUNT } from './tables.js';

/** The monsters that get Equipment::Adjust beside every class enemy. [IL_0a17] */
export const WEAPON_WIELDERS = Object.freeze([7, 12, 21, 24, 8, 15]);
/** An id past this is an expansion enemy: no magicka, no spellbook, the monster skill sweep. [IL_0645] */
export const EXPANSION_ID_FLOOR = 255;
export const ENTITY_CLASS = 5;
/** AdjustCareer's two marks. [IL_0717, IL_0749] */
export const BLOODLESS_INDEX = 2;
export const UNDEAD_TEAM = 13;
export const TOLERANCE_IMMUNE = 1;

/** AdjustCareer - a bloodless thing is immune to disease, paralysis and poison; team 13 to disease, and holy ground hurts it. [IL_070c] */
export function adjustCareer({ bloodIndex, team }) {
  const out = {};
  if (bloodIndex === BLOODLESS_INDEX) { out.disease = TOLERANCE_IMMUNE; out.paralysis = TOLERANCE_IMMUNE; out.poison = TOLERANCE_IMMUNE; }
  if (team === UNDEAD_TEAM) { out.disease = TOLERANCE_IMMUNE; out.damageFromHolyPlaces = true; }
  return out;
}

/** A class caster's magicka: the career's spell-point multiplier times its live Intelligence, truncated. [IL_06a9] */
export const maxMagickaOf = (spellPointMultiplierValue, intelligence) => Math.trunc(spellPointMultiplierValue * intelligence);

/** Equipment::Adjust runs for a class enemy or a listed wielder. [IL_0660] */
export const getsEquipment = (entityType, id) => entityType === ENTITY_CLASS || WEAPON_WIELDERS.includes(id);

/**
 * AdjustEnemy over a spawn view: Random.InitState(LoadID) seeds the walk (a zero LoadID leaves the stream alone);
 * then stats, skills, equipment, magicka, spells, career, passive specials, in that order. Every pass answers a patch
 * the host lays on its entity; nothing here writes one.
 *
 * view = { loadId, id, entityType, level, stats, skillLists: { primary, major, minor, misc }, castsMagic, languageSkill,
 *   baseSkill (the flat DFU value for an unlisted skill), career: { spellPointMultiplierValue, spellAbsorption,
 *   forbidden* }, team, bloodIndex, equipment: { items, equipped, equipSlotOf, handsOf, playerLevel },
 *   loadInProgress, unleveled } [IL_060c]
 */
export function adjustEnemy(view, next = null) {
  const draw = next ?? muStream(view.loadId ? Number(view.loadId) >>> 0 : 1);
  const isExpansion = view.id > EXPANSION_ID_FLOOR;
  const isClass = view.entityType === ENTITY_CLASS;
  const stats = adjustStats(draw, { mobileId: view.id, level: view.level, entityType: view.entityType, stats: view.stats });
  const skills = adjustSkills(draw, { entityType: view.entityType, asMonster: isExpansion, ...view.skillLists, level: view.level, castsMagic: view.castsMagic, languageSkill: view.languageSkill });
  const skillOf = (s) => skills.get(s) ?? view.baseSkill;
  const skillMap = {};
  for (let s = 0; s < SKILL_COUNT; s++) skillMap[s] = skillOf(s);
  let equipment = null;
  if (getsEquipment(view.entityType, view.id)) {
    equipment = adjustEquipment({ ...view.equipment, skills: skillMap, career: view.career, mobileId: view.id });
  }
  let maxMagicka = null, magicka = null;
  if (isClass && !isExpansion) {
    maxMagicka = maxMagickaOf(view.career.spellPointMultiplierValue, stats[1]);
    magicka = view.loadInProgress ? null : maxMagicka;
  }
  let spells = null;
  if (!isExpansion) {
    spells = adjustSpells(draw, { entityType: view.entityType, id: view.id, team: view.team, skills: skillOf, spellAbsorption: view.career?.spellAbsorption === true, unleveled: view.unleveled === true });
  }
  return { stats, skills, equipment, maxMagicka, magicka, spells, career: adjustCareer(view), passiveSpecials: true };
}

/**
 * ModifyEnemyAnimations - EnemyBasics.Enemies[46] and [49] repainted at Start. DFU's array keeps a Horse placeholder
 * at 39, so 46 is the Sorcerer (131) and 49 the Bard (134): the Sorcerer takes the Spellsword's sprite and frames,
 * the Bard the Battlemage's; both now cast. The frame tables are the DLL's own blobs. [IL_07e0]
 */
export const BASICS_PATCH = Object.freeze(new Map([
  [131, Object.freeze({ maleTexture: 476, femaleTexture: 475, hasRangedAttack1: false, castsMagic: true, primaryAttackAnimFrames: Object.freeze([0, 1, -1, 2, 3, 4, 5]), chanceForAttack2: 33, primaryAttackAnimFrames2: Object.freeze([5, 4, 3, -1, 2, 1, 0]), chanceForAttack3: 33, primaryAttackAnimFrames3: Object.freeze([0, 1, -1, 2, 2, 1, 0]), hasSpellAnimation: true, spellAnimFrames: Object.freeze([0, 1, 2, 3, 3]) })],
  [134, Object.freeze({ maleTexture: 490, femaleTexture: 489, hasRangedAttack1: true, hasRangedAttack2: true, castsMagic: true, primaryAttackAnimFrames: Object.freeze([0, 1, -1, 2, 3, 4, -1, 5, 0]), chanceForAttack2: 50, primaryAttackAnimFrames2: Object.freeze([4, 4, -1, 5, 0, 0]), chanceForAttack3: 0, rangedAttackAnimFrames: Object.freeze([3, 2, 0, 0, 0, -1, 1, 1, 2, 3]), hasSpellAnimation: true, spellAnimFrames: Object.freeze([0, 1, 2, 3, 3]) })],
]));
/** The basics row with the mod's repaint laid on it; any other id unchanged. */
export const patchBasics = (mobileId, basics) => (BASICS_PATCH.has(mobileId) ? { ...basics, ...BASICS_PATCH.get(mobileId) } : basics);
