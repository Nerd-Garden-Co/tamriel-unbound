// @ts-check
// ER-1 (design "Synergies the game checks for"): a core with its streak, or a core with a quirk, makes a named horse the
// stud book talks about. The five named ones ship as the table; each a number or a refusal.
import { tune } from './husbandryTunables.js';

/** @typedef {{ id: string, cores?: readonly string[], core?: string, quirk?: string }} Synergy */
/** @type {readonly Readonly<Synergy>[]} */
export const SYNERGIES = Object.freeze([
  Object.freeze({ id: 'biscuit', cores: Object.freeze(['lazy', 'fighter']) }),
  Object.freeze({ id: 'berserker', cores: Object.freeze(['brave', 'crazy']) }),
  Object.freeze({ id: 'schoolmaster', cores: Object.freeze(['steady', 'happy']) }),
  Object.freeze({ id: 'daymare', core: 'nervous', quirk: 'night-shy' }),
  Object.freeze({ id: 'the-pull', core: 'stubborn', quirk: 'picky-drinker' }),
]);

/** The synergies a horse carries: a pair of cores held as core and streak either way round; a core (at full strength) with a quirk. @param {{ core?: string|null, streak?: string|null, quirks?: readonly string[] }} h */
export function synergiesOf(h) {
  const held = [h.core, h.streak].filter((c) => typeof c === 'string');
  const out = [];
  for (const s of SYNERGIES) {
    if (s.cores) { if (s.cores.every((c) => held.includes(c))) out.push(s.id); }
    else if (s.core === h.core && (h.quirks ?? []).includes(s.quirk ?? '')) out.push(s.id);
  }
  return out;
}

/** What the synergies change. @param {readonly string[]} ids */
export function synergyEffects(ids) {
  const has = (id) => ids.includes(id);
  return {
    surgeMult: has('biscuit') ? tune('endurance.synergy.BISCUIT_SURGE_MULT') : 1,
    chargeMult: has('berserker') ? 1 + tune('endurance.synergy.BERSERKER_CHARGE') : 1,
    boltChance: has('berserker') ? tune('endurance.synergy.BERSERKER_BOLT') : 0,
    riderSkillFloor: has('schoolmaster') ? tune('endurance.synergy.SCHOOLMASTER_SKILL_FLOOR') : 0,
    unrideableAfterDark: has('daymare'),
    hydrationFails: has('the-pull'),
  };
}
