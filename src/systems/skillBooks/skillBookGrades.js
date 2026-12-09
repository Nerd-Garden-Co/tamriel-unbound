// @ts-check
// THE GRADES - what a book of each grade may teach and to where (ReadingBook IL_03f5-IL_044c: the ceiling by
// the skill's class, the advanced +20 and floor 40; UseItem's Intelligence bars), the owner's authored grade (to 70,
// 75 % of the grind), and the cap kinds `to <level>` / `by <points>` the ruling names. Every number a tunable.
import { tune } from './skillBooksTunables.js';

export const BASIC_SKILL_BOOK = 551;
export const ADVANCED_SKILL_BOOK = 552;
export const TOMES_OF_ARCANE_KNOWLEDGE = 553;
export const TABLET_OF_ARCANE_KNOWLEDGE = 554;
/** The port's row (vendor/skill-books/ItemTemplates.tuo.json): a master's manual, drawn with the mod's red advanced cover under
 *  archive 557 - 555/556 are Paints And Dyes' (M2-9), the mod's own four stop at 554. */
export const MASTERS_MANUAL = 557;
export const SKILL_BOOK_TEMPLATES = Object.freeze([BASIC_SKILL_BOOK, ADVANCED_SKILL_BOOK, TOMES_OF_ARCANE_KNOWLEDGE, TABLET_OF_ARCANE_KNOWLEDGE, MASTERS_MANUAL]);

export const GRADES = Object.freeze(['I', 'II', 'M-I', 'M-II', 'III']);
const GRADE_OF_TEMPLATE = Object.freeze({ 551: 'I', 552: 'II', 553: 'M-I', 554: 'M-II', 557: 'III' });
export const gradeOfTemplate = (template) => GRADE_OF_TEMPLATE[template] ?? null;
export const isSkillBookTemplate = (template) => Object.hasOwn(GRADE_OF_TEMPLATE, template);
export const isMagicGrade = (grade) => grade === 'M-I' || grade === 'M-II';
export const isAdvancedGrade = (grade) => grade === 'II' || grade === 'M-II';
export const isAuthoredGrade = (grade) => grade === 'III';

/** The ceiling of a grade for a skill of `cls` ('primary' | 'major' | 'minor' | 'misc'): the mod's by class, +20 advanced; the manual's flat 70. */
export function gradeCapLevel(grade, cls) {
  if (isAuthoredGrade(grade)) return tune('skillbooks.authored.CAP_LEVEL');
  const base = cls === 'primary' ? tune('skillbooks.grade.I.CAP_PRIMARY')
    : cls === 'major' ? tune('skillbooks.grade.I.CAP_MAJOR')
      : cls === 'minor' ? tune('skillbooks.grade.I.CAP_MINOR') : tune('skillbooks.grade.I.CAP_MISC');
  return base + (isAdvancedGrade(grade) ? tune('skillbooks.grade.II.CAP_BONUS') : 0);
}
export function gradeFloor(grade) {
  if (isAuthoredGrade(grade)) return tune('skillbooks.authored.FLOOR');
  return isAdvancedGrade(grade) ? tune('skillbooks.grade.II.FLOOR') : tune('skillbooks.grade.I.FLOOR');
}
export function gradeIntelligenceMin(grade) {
  switch (grade) {
    case 'I': return tune('skillbooks.grade.I.INT_MIN');
    case 'II': return tune('skillbooks.grade.II.INT_MIN');
    case 'M-I': return tune('skillbooks.grade.M.INT_MIN_I');
    case 'M-II': return tune('skillbooks.grade.M.INT_MIN_II');
    default: return tune('skillbooks.authored.INT_MIN');
  }
}
export function gradeTimeRatio(grade) {
  if (isAuthoredGrade(grade)) return tune('skillbooks.authored.TIME_RATIO');
  return isAdvancedGrade(grade) ? tune('skillbooks.grade.II.TIME_RATIO') : tune('skillbooks.grade.I.TIME_RATIO');
}
export const gradeNeedsMagicka = (grade) => isMagicGrade(grade);

/**
 * Where a plan for one skill ends: the subject's own cap when it names one (`to` a level, `by` points from `from`),
 * else the grade's ceiling for the skill's class; never past the ladder's max.
 * @param {{ kind: 'to'|'by', level?: number, points?: number }|null|undefined} subjectCap
 */
export function capLevelFor(grade, cls, from, max, subjectCap = null) {
  let cap;
  if (subjectCap?.kind === 'to' && Number.isFinite(subjectCap.level)) cap = subjectCap.level;
  else if (subjectCap?.kind === 'by' && Number.isFinite(subjectCap.points)) cap = from + subjectCap.points;
  else cap = gradeCapLevel(grade, cls);
  return Math.min(cap, max);
}

/**
 * The mod's verdict for one skill at `level` against a floor and a cap: 'train' inside [floor, cap), 'above' at or
 * past the cap (ReadingBook's "learned nothing" mark), 'below' under the floor ("too advanced").
 */
export function skillVerdict(level, floor, cap) {
  if (level >= cap) return 'above';
  if (level < floor) return 'below';
  return 'train';
}
