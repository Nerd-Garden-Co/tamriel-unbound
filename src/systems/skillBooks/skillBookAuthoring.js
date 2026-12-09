// @ts-check
// PLAYER-AUTHORED HIGHER GRADES - a character at the skill's max writes a master's manual that
// trains the skill to 70 in three quarters of the grind. The law judges the author and prices the writing; the host
// takes the gold and the hours and mints the item through skillBookItems.js.
import { tune } from './skillBooksTunables.js';
import { packIdFor } from './skillBookSubjects.js';
import { MASTERS_MANUAL } from './skillBookGrades.js';

/** @typedef {import('./skillGrind.js').Ladder} Ladder */

export const AUTHOR_TEXT = Object.freeze({
  notMaster: 'Only a master of the skill may write a manual of it.',
  intelligence: 'You lack the wit to set the skill down in words.',
});

/**
 * May `ladder`'s character author a manual of `key`? The permanent level must reach the skill's max
 * (AUTHOR_MIN_SKILL; a Master Skills climb past it counts) and Intelligence the author's bar.
 * @param {Ladder} ladder
 */
export function judgeAuthor(ladder, key) {
  const level = ladder.levelOf(key);
  if (level < tune('skillbooks.authored.AUTHOR_MIN_SKILL')) return { ok: false, refused: 'not-master', text: AUTHOR_TEXT.notMaster, level };
  const intelligence = ladder.intelligence();
  if (intelligence < tune('skillbooks.authored.AUTHOR_MIN_INT')) return { ok: false, refused: 'intelligence', text: AUTHOR_TEXT.intelligence, level };
  return { ok: true, refused: null, text: null, level };
}

/** What a writing costs: gold and classic hours (the host takes both). */
export const authoringCost = () => ({ gold: tune('skillbooks.authored.GOLD'), hours: tune('skillbooks.authored.WRITE_HOURS') });

/** A manual's title and `message` for a Daggerfall skill: "Master's Manual: <Skill>", the pack id of its skill. */
export function manualRecord(ladder, key, authorName) {
  const id = typeof key === 'number' ? key : 0;
  return { message: packIdFor(MASTERS_MANUAL, id), title: `Master's Manual: ${ladder.nameOf(key)}`, author: authorName ?? null, skill: key };
}

/**
 * The whole act: the judgement, the cost, the record of the one copy written. The host mints the item from the
 * record (skillBookItems.js createMastersManual) after it has taken the cost.
 * @param {{ ladder: Ladder, key: string|number, authorName: string|null }} a
 */
export function authorSkillBook({ ladder, key, authorName }) {
  const j = judgeAuthor(ladder, key);
  if (!j.ok) return { ok: false, refused: j.refused, text: j.text, cost: null, record: null };
  return { ok: true, refused: null, text: null, cost: authoringCost(), record: manualRecord(ladder, key, authorName) };
}
