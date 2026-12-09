// @ts-check
// CRAFT-C3: THE RUNG WORDS the card, the tooltip and the maker windows (C6) show for the stat law - the four crafted-only
// rungs' lines, the sign, a found piece in a slot. The ids are the tables' (net/craft/rungs.js, ladder.js); nothing here is
// a law. Read in the player's language, as craftWords.js's are.
import { t } from '../../systems/textManager.js';
import { rungRow, rungLineMult, FOUND_FILL_GRADE } from '../../net/craft/rungs.js';
import { ladderTier } from '../../net/craft/ladder.js';
import { GRADE_NAMES } from '../../net/craft/grades.js';

/** @type {Record<string, () => string>} */
const RUNG = {
  fine: () => t('prof.craft.rung.fine', 'Fine'), superior: () => t('prof.craft.rung.superior', 'Superior'),
  masterwork: () => t('prof.craft.rung.masterwork', 'Masterwork'), exquisite: () => t('prof.craft.rung.exquisite', 'Exquisite'),
};
/** A rung's word, in the player's language; a found tier's its ladder label. */
export const rungWord = (/** @type {string} */ id) => RUNG[id]?.() ?? ladderTier(id)?.label ?? id;
/** The line a rung piece's card carries over its lines: "Fine: every line x1.10". */
export function rungLawLine(/** @type {string} */ rarity) {
  const row = rungRow(rarity);
  if (!row) return '';
  return t('prof.craft.rung.law', '{rung}: every line x{mult}, +{step} to the blow, +{armor} armor', { rung: rungWord(rarity), mult: rungLineMult(rarity).toFixed(2), step: row.step, armor: row.armor });
}
/** A line's effective reading beside its stored one: "+40% damage (x1.10: 44)". */
export const rungLineNote = (/** @type {string} */ rarity, /** @type {number} */ effective) => (rungRow(rarity) ? t('prof.craft.rung.lineNote', '(x{mult}: {value})', { mult: rungLineMult(rarity).toFixed(2), value: effective }) : '');
/** The sign on a record piece a hand made: "signed by Silverthorn". */
export const signedLine = (/** @type {string} */ maker) => t('prof.craft.rung.signed', 'signed by {maker}', { maker });
/** What a found piece stands as in a slot: "fills the blade as Flawless Daedric". */
export function foundFillLine(/** @type {string} */ slot, /** @type {string} */ material, /** @type {string} */ rarity) {
  const g = FOUND_FILL_GRADE[rarity] ?? 0;
  return t('prof.craft.rung.foundFill', 'fills the {slot} as {grade} {material}', { slot, grade: GRADE_NAMES[g] ?? GRADE_NAMES[0], material });
}
/** The refusal words the fill law adds in C3. */
export const RUNG_REFUSALS = Object.freeze({
  'fill-found': () => t('prof.craft.refuse.fillFound', 'That piece fills no slot'),
});
