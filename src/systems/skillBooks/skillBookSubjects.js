// @ts-check
// WHAT A BOOK TEACHES - the mod's fourteen subjects off the IL (SkillBooks.GetSkillList IL_07e0: `message`
// 0..13 to a list of DFCareer.Skills; 13 = three random schools of the six), the thirteen basic and thirteen
// advanced titles (BasicSkillBook / AdvancedSkillBook .cctor), and the registry ER-6's technique books join: a
// subject names its skills by KEY - Daggerfall's are the skill ids 0..34, a rider line's are its own strings - and
// the ladder a plan runs over resolves them.
import { SKILLS } from '../skills.js';
import { tune } from './skillBooksTunables.js';

const S = SKILLS;
/** The mod's switch table, in its own order (IL_082b's jump table). */
export const MOD_SUBJECT_SKILLS = Object.freeze([
  Object.freeze([S.Axe, S.BluntWeapon, S.LongBlade]),
  Object.freeze([S.HandToHand, S.ShortBlade, S.Backstabbing]),
  Object.freeze([S.Archery, S.Stealth]),
  Object.freeze([S.Jumping, S.Swimming, S.Climbing]),
  Object.freeze([S.Medical, S.CriticalStrike]),
  Object.freeze([S.Etiquette]),
  Object.freeze([S.Streetwise]),
  Object.freeze([S.Mercantile]),
  Object.freeze([S.Centaurian, S.Spriggan, S.Nymph]),
  Object.freeze([S.Dragonish, S.Harpy, S.Giantish]),
  Object.freeze([S.Orcish]),
  Object.freeze([S.Daedric, S.Impish]),
  Object.freeze([S.Lockpicking]),
]);
/** GetMagicSkills' six, in its yield order (Alteration, Destruction, Illusion, Mysticism, Restoration, Thaumaturgy). */
export const MAGIC_SUBJECT_POOL = Object.freeze([S.Alteration, S.Destruction, S.Illusion, S.Mysticism, S.Restoration, S.Thaumaturgy]);
/** The magic books' subject: three schools drawn when the plan is made (the mod re-drew them at every reading, pinned as-is). */
export const MAGIC_SUBJECT_ID = 'mod:magic';
/**
 * A book's `message` is its PACK BOOK ID (MB-B's books door opens the text by it and names the item by the mapping's
 * title): the base + the subject for a basic book, + 20 + the subject for an advanced one, + 13 the tomes, + 33 the
 * tablet, + 1000 + the skill id for a master's manual (no text of its own). The mod kept `message` = 0..13; the
 * port's ids keep the item's name off the classic table (itemInfo's Books arm reads bookTitle(message)).
 */
export const SKILL_BOOK_PACK_ID_BASE = 798761100;
export const ADVANCED_ID_OFFSET = 20;
export const TOMES_ID_OFFSET = 13;
export const TABLET_ID_OFFSET = 33;
export const MANUAL_ID_OFFSET = 1000;

export const BASIC_TITLES = Object.freeze([
  'The Squires Martial Techniques', 'The Uncouth Combat Primer', 'The Hunters Handbook',
  'A Squires Guide To Physical Improvement', 'Anatomy of the Tamriel Races', 'Good Manners in Polite Society',
  'The Vernacular of the Lower Classes', 'Haggling: A travelers guide to the Sentinel markets',
  'Languages of the Woodland Creatures vol 1', 'Languages Of The Mountain Races vol 1',
  'The Guttural Sounds of the Pig Children', 'Infernal Tongues vol 1', 'Secure Vaults: The history of locksmithing',
]);
/** GetSkillBookName's one special arm: a basic book at subject 13 (never minted - Range(0, 13) stops at 12; pinned). */
export const BASIC_MAGIC_TITLE = 'Tomes Of Magic';
export const ADVANCED_TITLES = Object.freeze([
  'The Knights Martial Techniques', 'The Crouching Fist and the Hidden Blade', 'The Art Of The Hunt',
  'The Anatomy of the Athlete', 'Physicians Lexicon', 'A Treatise on the Mannerisms of the Courts of the Illiac Bay',
  'Diary of a Footpad', 'The Theory of Supply and Demand', 'Languages of the Woodland Creatures vol 2',
  'Languages Of The Mountain Races vol 2', 'Dining in Orsinium : Common Orcish Phrasebook', 'Infernal Tongues vol 2',
  'The Locksmiths Index of Lock Variations',
]);
export const TOMES_TITLE = 'Tomes of Arcane Knowledge';
export const TABLET_TITLE = 'Tablet of Arcane Knowledge';
/** The mod's mint: Range(0, 13) - subjects 0..12. */
export const ROLLED_SUBJECT_COUNT = 13;

/**
 * @typedef {object} SkillBookSubject
 * @property {string} id            unique: the mod's are `mod:<n>`, the magic one `mod:magic`, a manual `manual:<skill id>`
 * @property {string} title
 * @property {string} grade         'I' | 'II' | 'M-I' | 'M-II' | 'III' (skillBookGrades.js)
 * @property {ReadonlyArray<string|number>} skills   keys the ladder resolves (a magic subject's are drawn at the plan)
 * @property {{ kind: 'to'|'by', level?: number, points?: number }|null} [cap]   a subject's own cap over the grade's (ER-6's `by 1`)
 * @property {number|null} [floor]
 * @property {string} [ladder]      'df' (default) or the registering lane's ladder name (ER-6: 'rider')
 */

/** @type {Map<string, SkillBookSubject>} */
const _subjects = new Map();
/** ER-6's door: a subject (a technique book) by id; a second registration of an id replaces it. @param {SkillBookSubject} s */
export function registerSkillBookSubject(s) {
  if (!s || typeof s.id !== 'string' || !s.id || !Array.isArray(s.skills) || !s.skills.length) throw new Error('a skill-book subject needs an id and skills');
  const row = Object.freeze({ ...s, skills: Object.freeze([...s.skills]), cap: s.cap ?? null, floor: s.floor ?? null, ladder: s.ladder ?? 'df' });
  _subjects.set(row.id, row);
  return row;
}
export const skillBookSubject = (id) => _subjects.get(id) ?? null;
export const registeredSubjectIds = () => [...new Set([...MOD_SUBJECT_IDS, ..._subjects.keys()])];

/** The mod's subjects as the registry's rows (the law reads every subject through one shape). */
export const MOD_SUBJECT_IDS = Object.freeze([...MOD_SUBJECT_SKILLS.map((_, i) => `mod:${i}`), MAGIC_SUBJECT_ID]);
for (let i = 0; i < MOD_SUBJECT_SKILLS.length; i++) {
  registerSkillBookSubject({ id: `mod:${i}`, title: BASIC_TITLES[i], grade: 'I', skills: MOD_SUBJECT_SKILLS[i] });
}
registerSkillBookSubject({ id: MAGIC_SUBJECT_ID, title: TOMES_TITLE, grade: 'M-I', skills: MAGIC_SUBJECT_POOL });

/** The `message` a book of `template` carries for a subject (0..12 / the magic one / a manual's skill id). */
export function packIdFor(template, subject) {
  if (template === 551) return SKILL_BOOK_PACK_ID_BASE + subject;
  if (template === 552) return SKILL_BOOK_PACK_ID_BASE + ADVANCED_ID_OFFSET + subject;
  if (template === 553) return SKILL_BOOK_PACK_ID_BASE + TOMES_ID_OFFSET;
  if (template === 554) return SKILL_BOOK_PACK_ID_BASE + TABLET_ID_OFFSET;
  if (template === 557) return SKILL_BOOK_PACK_ID_BASE + MANUAL_ID_OFFSET + subject;
  return 0;
}
/** A book's subject id from its template and `message`, else null (a message outside the pack's ids is no subject). */
export function subjectIdOf(template, message) {
  if (!Number.isInteger(message)) return null;
  const n = message - SKILL_BOOK_PACK_ID_BASE;
  if (template === 551 && n >= 0 && n < MOD_SUBJECT_SKILLS.length) return `mod:${n}`;
  if (template === 552 && n >= ADVANCED_ID_OFFSET && n < ADVANCED_ID_OFFSET + MOD_SUBJECT_SKILLS.length) return `mod:${n - ADVANCED_ID_OFFSET}`;
  if ((template === 553 && n === TOMES_ID_OFFSET) || (template === 554 && n === TABLET_ID_OFFSET)) return MAGIC_SUBJECT_ID;
  if (template === 557 && n >= MANUAL_ID_OFFSET && n < MANUAL_ID_OFFSET + 35) return `manual:${n - MANUAL_ID_OFFSET}`;
  return null;
}
/** A manual's subject, minted on demand: one skill, grade III, the author's title. */
export function manualSubject(skillId, title) {
  return Object.freeze({ id: `manual:${skillId}`, title, grade: 'III', skills: Object.freeze([skillId]), cap: null, floor: null, ladder: 'df' });
}
/** Every id the pack's mapping names: 13 basic, 13 advanced, the tomes, the tablet. */
export const PACK_BOOK_IDS = Object.freeze([
  ...MOD_SUBJECT_SKILLS.map((_, i) => SKILL_BOOK_PACK_ID_BASE + i),
  SKILL_BOOK_PACK_ID_BASE + TOMES_ID_OFFSET,
  ...MOD_SUBJECT_SKILLS.map((_, i) => SKILL_BOOK_PACK_ID_BASE + ADVANCED_ID_OFFSET + i),
  SKILL_BOOK_PACK_ID_BASE + TABLET_ID_OFFSET,
]);

/**
 * The skills a subject trains at the plan - the magic subject draws `skillbooks.grade.M.SCHOOLS` of the six on the
 * stream handed in (OrderBy(rng.Next).Take(3): a shuffle, the first three), every other subject its list as is.
 * @param {SkillBookSubject} subject @param {() => number} rolls
 */
export function subjectSkillsAtPlan(subject, rolls) {
  if (subject.id !== MAGIC_SUBJECT_ID) return [...subject.skills];
  const pool = [...subject.skills];
  const keys = pool.map(() => rolls());
  const order = pool.map((_, i) => i).sort((a, b) => keys[a] - keys[b]);
  return order.slice(0, tune('skillbooks.grade.M.SCHOOLS')).map((i) => pool[i]);
}
