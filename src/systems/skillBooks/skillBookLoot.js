// @ts-check
// WHERE A BOOK TURNS UP - the mod's two hooks off the IL, 1:1 with every number a tunable:
// SkillBookLoot_OnEnemyDeath (IL_0974: a human or one of six brutes, the luck roll, the mage classes' +10, the
// one-in-twenty magic book, the worn condition) and AddSkillBooks_OnLootSpawned (IL_0af0: a bookseller's shelf by
// its quality). Pure over a roll stream; the install registers them on the two event homes.
import { tune } from './skillBooksTunables.js';
import { BASIC_SKILL_BOOK, ADVANCED_SKILL_BOOK, TOMES_OF_ARCANE_KNOWLEDGE, TABLET_OF_ARCANE_KNOWLEDGE } from './skillBookGrades.js';
import { LOOT_CONTAINER_TYPES } from '../sceneCache.js';
import { BUILDING_TYPES } from '../../world/buildingNames.js';
import { MOBILE_TYPES } from '../../characters/mobile/mobileTypes.js';

/** Unity's Random.Range(int, int): the max is exclusive. */
export const rangeInt = (min, maxExclusive, rolls) => (maxExclusive <= min ? min : min + Math.floor(rolls() * (maxExclusive - min)));

/** HumanoidCheck (IL_0abc): Orc, Centaur, Orc Sergeant, Giant, Orc Shaman, Orc Warlord. */
export const HUMANOID_IDS = Object.freeze([MOBILE_TYPES.Orc, MOBILE_TYPES.Centaur, MOBILE_TYPES.OrcSergeant, MOBILE_TYPES.Giant, MOBILE_TYPES.OrcShaman, MOBILE_TYPES.OrcWarlord]);
/** The four classes the roll favours: ids 128..131 (Mage, Spellsword, Battlemage, Sorcerer). */
export const isMageClass = (mobileType) => mobileType > 127 && mobileType < 132;
/** MobileAffinity.Human (8) or the brutes' list. */
export const dropsSkillBooks = (affinity, mobileType) => affinity === 'Human' || HUMANOID_IDS.includes(mobileType);

/**
 * The death roll: the template a body carries, or null; `conditionDivisor` is the Range(1, 5) the book's condition
 * is divided by. Rolls in the IL's order: the main roll, then the one-in-twenty, then the divisor.
 * @param {{ affinity: string|null|undefined, mobileType: number, luck: number, rolls: () => number }} a
 */
export function skillBookForDeath({ affinity, mobileType, luck, rolls }) {
  if (!dropsSkillBooks(affinity, mobileType)) return null;
  const mage = isMageClass(mobileType);
  let roll = rangeInt(1, tune('skillbooks.loot.DEATH_ROLL_MAX'), rolls) + Math.trunc(luck / tune('skillbooks.loot.LUCK_STEP'));
  if (mage) roll += tune('skillbooks.loot.MAGE_BONUS');
  let template = 0;
  if (roll > tune('skillbooks.loot.ADVANCED_OVER')) {
    let r = rangeInt(1, tune('skillbooks.loot.MAGIC_ROLL_MAX'), rolls);
    if (mage) r += tune('skillbooks.loot.MAGIC_MAGE_BONUS');
    template = r < tune('skillbooks.loot.MAGIC_AT') ? ADVANCED_SKILL_BOOK : TABLET_OF_ARCANE_KNOWLEDGE;
  } else if (roll > tune('skillbooks.loot.BASIC_OVER')) {
    let r = rangeInt(1, tune('skillbooks.loot.MAGIC_ROLL_MAX'), rolls);
    if (mage) r += tune('skillbooks.loot.MAGIC_MAGE_BONUS');
    template = r < tune('skillbooks.loot.MAGIC_AT') ? BASIC_SKILL_BOOK : TOMES_OF_ARCANE_KNOWLEDGE;
  }
  if (!template) return null;
  return { template, conditionDivisor: rangeInt(1, tune('skillbooks.loot.CONDITION_DIVISOR_MAX'), rolls) };
}

/** The shelf's book count ceiling by the building's quality (the IL's switch on quality - 5). */
export function shelfBookCeiling(quality) {
  const q = quality - 5;
  if (q >= 0 && q <= 3) return tune('skillbooks.loot.SHELF_COUNT_Q5');
  if (q >= 4 && q <= 7) return tune('skillbooks.loot.SHELF_COUNT_Q9');
  if (q >= 8 && q <= 11) return tune('skillbooks.loot.SHELF_COUNT_Q13');
  if (q >= 12 && q <= 15) return tune('skillbooks.loot.SHELF_COUNT_Q17');
  return tune('skillbooks.loot.SHELF_COUNT_LOW');
}

/** One shelf book by Range(1, 101): the tablet over 95, the tomes over 85, an advanced over 60, else a basic. */
export function shelfBookTemplate(rolls) {
  const r = rangeInt(1, 101, rolls);
  if (r > tune('skillbooks.loot.SHELF_TABLET_OVER')) return TABLET_OF_ARCANE_KNOWLEDGE;
  if (r > tune('skillbooks.loot.SHELF_TOMES_OVER')) return TOMES_OF_ARCANE_KNOWLEDGE;
  if (r > tune('skillbooks.loot.SHELF_ADVANCED_OVER')) return ADVANCED_SKILL_BOOK;
  return BASIC_SKILL_BOOK;
}

/**
 * A bookseller's shelf (ShopShelves in a Bookseller): Range(0, ceiling) books, each rolled; anywhere else nothing.
 * @param {{ containerType: number, buildingType: number|undefined, quality: number|undefined, rolls: () => number }} a
 */
export function skillBooksForShelf({ containerType, buildingType, quality, rolls }) {
  if (containerType !== LOOT_CONTAINER_TYPES.ShopShelves || buildingType !== BUILDING_TYPES.Bookseller) return [];
  const n = rangeInt(0, shelfBookCeiling(quality ?? 0), rolls);
  const out = [];
  for (let i = 0; i < n; i++) out.push(shelfBookTemplate(rolls));
  return out;
}
