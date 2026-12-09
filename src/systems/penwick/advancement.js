// MB-L3b: The Penwick Papers' governing attributes and the pack's weight, the law off the IL [SkillAdvancement::
// CalculateSkillUsesForAdvancement, ::CalculatePlayerLevel, ::LevelButton_OnMouseClick, EncumbranceDetails::
// CollectEncumbranceData]. Which skill the vanilla hook asks about is the host's (the mod guesses by value).
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;
const f = Math.fround;

/** The uses multiplier per skill [SkillAdvancement::.cctor], by DFU skill index. */
export const ADJUSTMENTS = Object.freeze({
  25: 0.6, 33: 1.0, 31: 1.15, 19: 0.6, 32: 1.15, 11: 0.5, 18: 0.9, 34: 0.9, 9: 0.5, 22: 1.1, 20: 0.85, 7: 0.5, 1: 0.8, 6: 0.5, 30: 1.15,
  5: 0.5, 24: 0.7, 12: 0.5, 3: 0.85, 13: 0.5, 29: 1.15, 0: 0.8, 14: 1.0, 27: 0.6, 8: 0.5, 4: 0.5, 15: 0.8, 23: 0.8, 21: 1.0, 28: 1.25,
  10: 0.5, 16: 1.0, 2: 0.8, 17: 0.5, 26: 0.6,
});
export const SKILL_COUNT = 35;
export const LEVEL_SOUND = 360;
export const LEVEL_BUTTON = Object.freeze({ position: [4, 33], size: [132, 8], shortcut: 83 });

/**
 * Uses to the next point [::CalculateSkillUsesForAdvancement]: the vanilla shape x 1 / sqrt((stat - 9) / 50) x the
 * skill's adjustment x 2 when the skill has caught its attribute. skill: the DFU index; statValue its governing
 * attribute's permanent value. Returns {uses, adjusted}; adjusted false when the table lacks the skill.
 */
export function skillUsesForAdvancement({ skill, skillValue, multiplier, careerMultiplier, level, statValue }) {
  const stat = Math.min(Math.max(statValue, T['penwick.advance.statMin']), T['penwick.advance.statMax']);
  const factor = 1 / f(Math.sqrt(f(f(stat - T['penwick.advance.statShift']) / T['penwick.advance.statSpan'])));
  const penalty = f(skillValue) < stat ? 1 : T['penwick.advance.overStatPenalty'];
  const adjusted = Object.hasOwn(ADJUSTMENTS, skill);
  const adj = adjusted ? ADJUSTMENTS[skill] : 1;
  const pow = Math.pow(T['penwick.advance.levelBase'], level);
  const vanilla = f(f(skillValue * multiplier) * careerMultiplier) * pow * T['penwick.advance.usesScale'] / T['penwick.advance.usesDivisor'] + 1;
  return { uses: Math.floor(vanilla * (factor * adj * penalty)), adjusted };
}

/** The level [::CalculatePlayerLevel] and the bar's percent [::LevelButton_OnMouseClick] by the player's skills per level. */
export const playerLevel = (startingSum, currentSum, skillPerLevel = T['penwick.advance.skillPerLevel']) => Math.floor(f(f(currentSum - startingSum + T['penwick.advance.levelOffset']) / skillPerLevel));
export const levelProgress = (startingSum, currentSum, skillPerLevel = T['penwick.advance.skillPerLevel']) => Math.trunc(f(f(f(f(currentSum - startingSum) + T['penwick.advance.levelOffset']) / skillPerLevel) % 1) * 100);

/** The pack's weight by kind [EncumbranceDetails::CollectEncumbranceData]. items: [{count, unitKg, ingredient, enchanted, group}]. */
export function encumbrance(gold, items) {
  const w = { gold: f(gold * f(T['penwick.pack.goldKg'])), ingredients: 0, weapons: 0, armor: 0, other: 0 };
  for (const it of items) {
    const kg = f(it.count * it.unitKg);
    if (it.ingredient && !it.enchanted) w.ingredients = f(w.ingredients + kg);
    else if (it.group === 3) w.weapons = f(w.weapons + kg);
    else if (it.group === 2) w.armor = f(w.armor + kg);
    else w.other = f(w.other + kg);
  }
  return w;
}
