// @ts-check
// ER-6 (ENDURANCE-PLAN default 12): the technique books ride on M2-11's skill books. Every technique is a subject over
// the RIDER ladder (the five lines, levels 0-100, the two-mastered cap as the ladder's max) with a `by 1` cap: the book
// queues one point of the line on the training clock and, when it lands, opens the technique's practice gate. M2-11's
// shapes (SkillBookSubject, Ladder) are matched by name here and never imported - the host hands `registerSkillBookSubject`
// in, so the law stays import-free of a live lane's files.
import { LINES, LINE_TECHNIQUES, TECHNIQUES, techniqueOf, lineCap, lineClass, lineGrindMinutes, readTechnique } from './skillLines.js';

export const RIDER_LADDER = 'rider';
export const TECHNIQUE_GRADE = 'I';
const TITLE = Object.freeze({ horsemanship: 'Horsemanship', husbandry: 'Husbandry', wayfinding: 'Wayfinding', veterinary: 'Veterinary', cavalry: 'Cavalry' });
const words = (id) => id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

/** A technique's subject id. */
export const subjectIdOf = (technique) => `rider:${technique}`;
/** The technique a subject id names, or null. */
export const techniqueOfSubject = (id) => (typeof id === 'string' && id.startsWith('rider:') && TECHNIQUES.includes(id.slice(6)) ? id.slice(6) : null);

/** One subject row per technique, in the lines' order: grade I, the line as the skill, cap by one point, the rider ladder. */
export const TECHNIQUE_SUBJECTS = Object.freeze(LINES.flatMap((line) => LINE_TECHNIQUES[line].map((t) => Object.freeze({
  id: subjectIdOf(t), title: `${words(t)} (a ${TITLE[line]} technique)`, grade: TECHNIQUE_GRADE, skills: Object.freeze([line]), cap: Object.freeze({ kind: 'by', points: 1 }), floor: null, ladder: RIDER_LADDER, technique: t,
}))));

/** Register every technique book with M2-11's door (`registerSkillBookSubject`), handed in by the host. @param {(s: object) => unknown} register */
export function registerRiderTechniqueBooks(register) {
  for (const s of TECHNIQUE_SUBJECTS) register(s);
  return TECHNIQUE_SUBJECTS.map((s) => s.id);
}

/**
 * The rider ladder over a rider record (M2-11's Ladder shape): a raise writes the line, the max is the two-mastered cap,
 * the grind is the line's own. The record is the host's; `raise` mutates its `lines` as DfLadder mutates the entity.
 * @param {{ lines: Record<string, number> }} rider @param {number} intelligence
 */
export function riderLadder(rider, intelligence = 50) {
  const line = (key) => (LINES.includes(String(key)) ? String(key) : null);
  return Object.freeze({
    name: RIDER_LADDER,
    levelOf: (key) => { const l = line(key); return l ? Math.max(0, rider.lines[l] ?? 0) : 0; },
    raise: (key, to) => { const l = line(key); if (!l || !((rider.lines[l] ?? 0) < to) || to > lineCap(rider.lines, l)) return false; rider.lines[l] = to; return true; },
    classOf: (key) => { const l = line(key); return l ? lineClass(rider.lines, l) : 'misc'; },
    maxOf: (key) => { const l = line(key); return l ? lineCap(rider.lines, l) : 0; },
    grindMinutesPerPoint: (_key, level) => lineGrindMinutes(level),
    nameOf: (key) => { const l = line(key); return l ? TITLE[l] : String(key); },
    intelligence: () => (Number.isFinite(intelligence) ? intelligence : 50),
  });
}

/** When a technique book's point lands the technique is read (the practice gate opens); a subject that is no technique changes nothing. @param {import('./skillLines.js').Rider} r */
export function bookLanded(r, subjectId) {
  const t = techniqueOfSubject(subjectId);
  if (!t || !techniqueOf(t)) return { ok: false, reason: 'not-a-technique', rider: r };
  return readTechnique(r, t);
}
