// the governing attributes' HOST [SkillAdvancement::FormulaHelper_CalculateSkillUsesForAdvancement,
// ::CalculatePlayerLevel, ::LevelButton_OnMouseClick] over systems/penwick/advancement.js: the vanilla uses hook
// answered with the mod's uses for the SKILL THE HOST NAMES (the mod guesses the skill by its value; the port hands the
// index), the level off the skill sums, the sheet's level button and its bar. `deps`: enabled() (the GoverningAttributes
// row), skillPerLevel() (the Advancement.SkillPerLevel row), player() {level, stats[8], skills[35] (permanent),
// startingSkillSum, currentSkillSum, careerMultiplier}.
import { skillUsesForAdvancement, playerLevel, levelProgress, LEVEL_SOUND, LEVEL_BUTTON } from '../../systems/penwick/advancement.js';
import { SKILL_ADVANCEMENT_MULTIPLIER } from '../../systems/advancement.js';

/** DFCareer.GetSkillPrimaryStat: each DFU skill's governing attribute (Strength 0 .. Luck 7). */
export const GOVERNING_STAT = Object.freeze([1, 5, 5, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 3, 3, 4, 0, 3, 6, 6, 2, 2, 2, 2, 2, 2, 3, 3, 3, 0, 0, 3, 3]);

export function createAdvancementHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  return {
    drain() { const a = acts; acts = []; return a; },
    /** The vanilla hook [FormulaHelper.CalculateSkillUsesForAdvancement]: the mod's uses, or null to leave the vanilla answer. */
    usesFor(skill) {
      if (!deps.enabled()) return null;
      const p = deps.player();
      const stat = GOVERNING_STAT[skill];
      if (stat === undefined) return null;
      const r = skillUsesForAdvancement({ skill, skillValue: p.skills[skill], multiplier: SKILL_ADVANCEMENT_MULTIPLIER[skill], careerMultiplier: p.careerMultiplier, level: p.level, statValue: p.stats[stat] });
      return r.uses;
    },
    /** [::CalculatePlayerLevel]: the level by the player's skills per level. */
    level() {
      const p = deps.player();
      return playerLevel(p.startingSkillSum, p.currentSkillSum, deps.skillPerLevel());
    },
    /** The sheet's level button: its place, its bar's percent, the click's sound. */
    levelButton() {
      const p = deps.player();
      const percent = levelProgress(p.startingSkillSum, p.currentSkillSum, deps.skillPerLevel());
      emit({ act: 'levelBar', percent, sound: LEVEL_SOUND });
      return { position: LEVEL_BUTTON.position, size: LEVEL_BUTTON.size, shortcut: LEVEL_BUTTON.shortcut, percent };
    },
  };
}
