// @ts-check
// Races Redone 1.3.7's two tables restated off the IL (vendor/races-redone/il/Races_Redone.il.txt:
// ClassicRules IL_0524-0922, ModernRules IL_0930-0d10, RacesRedone_DamageMod / _ToHitMod IL_102c-12cf) and the
// Tamriel Unbound table read off the tunables - three pure builders of one record shape. A delta here is in STEPS
// (1 = the mod's smallNumber, 2 = its bigNumber); the law scales them.
import { RACES } from '../races.js';
import { SKILLS } from '../skills.js';
import { tune, tuneOr0 } from './raceTunables.js';

export const RULESETS = Object.freeze(['dfu', 'classic', 'modern', 'modern-half', 'modern-none', 'tuo']);
export const STAT_KEYS = Object.freeze(['strength', 'intelligence', 'willpower', 'agility', 'endurance', 'personality', 'speed', 'luck']);
export const RACE_KEY_BY_ID = Object.freeze(Object.fromEntries(Object.entries(RACES).map(([k, v]) => [v, k])));
/** DFCareer.EffectFlags bits, the race template's four flag fields. */
export const EFFECT = Object.freeze({ paralysis: 1, magic: 2, poison: 4, fire: 8, frost: 16, shock: 32, disease: 64 });
/** DFCareer.SpecialAbilityFlags bits the mod sets on the career. */
export const ABILITY = Object.freeze({ acuteHearing: 1, athleticism: 2, adrenalineRush: 4 });
/** The combat table's weapon-skill columns: null = no weapon (hand to hand). */
export const COMBAT_SKILLS = Object.freeze(['none', SKILLS.ShortBlade, SKILLS.LongBlade, SKILLS.Axe, SKILLS.BluntWeapon, SKILLS.Archery]);

const stepsOf = (pairs) => Object.freeze(Object.fromEntries(pairs));

/** ClassicRules: Arena's sex-split tables, every cell +-1 step (the IL's literal 10). */
const CLASSIC = Object.freeze({
  Argonian: { male: stepsOf([['agility', 1], ['speed', 1], ['endurance', -1]]), female: stepsOf([['strength', 1], ['endurance', -1]]) },
  Breton: { male: stepsOf([['intelligence', 1], ['willpower', 1], ['strength', -1], ['endurance', -1]]), female: stepsOf([['intelligence', 1], ['willpower', 1], ['strength', -1], ['endurance', -1]]) },
  DarkElf: { male: stepsOf([['strength', 1], ['intelligence', 1], ['willpower', -1], ['personality', -1]]), female: stepsOf([['intelligence', 1], ['willpower', -1]]) },
  HighElf: { male: stepsOf([['intelligence', 1], ['willpower', 1], ['strength', -1], ['endurance', -1]]), female: stepsOf([['intelligence', 1], ['personality', 1], ['strength', -1], ['endurance', -1]]) },
  Khajiit: { male: stepsOf([['endurance', 1], ['willpower', -1], ['agility', -1]]), female: stepsOf([['luck', 1]]) },
  Nord: { male: stepsOf([['strength', 1], ['endurance', 1], ['intelligence', -1], ['willpower', -1], ['agility', -1]]), female: stepsOf([['luck', 1], ['intelligence', -1]]) },
  Redguard: { male: stepsOf([['agility', 1], ['luck', 1], ['intelligence', -1], ['willpower', -1], ['endurance', -1]]), female: stepsOf([['speed', 1], ['luck', 1], ['strength', -1], ['intelligence', -1], ['willpower', -1], ['endurance', -1]]) },
  WoodElf: { male: stepsOf([['agility', 1], ['speed', 1], ['endurance', -1], ['luck', -1]]), female: stepsOf([]) },
});

/** ModernRules: gender-neutral steps (1 = smallNumber, 2 = bigNumber), the flag fields it SETS (null = untouched),
 *  the career abilities, the spell-point addend, the breath refill. */
const MODERN = Object.freeze({
  Argonian: { stats: stepsOf([['intelligence', 1], ['agility', 1], ['speed', 1], ['personality', -2], ['endurance', -1]]), immunity: EFFECT.poison, resistance: EFFECT.disease, waterBreathing: true },
  Breton: { stats: stepsOf([['intelligence', 1], ['willpower', 1], ['strength', -1], ['endurance', -1]]), spellPointBonus: 0.5 },
  DarkElf: { stats: stepsOf([['strength', 1], ['intelligence', 1], ['speed', 1], ['willpower', -2], ['personality', -1]]), resistance: EFFECT.fire },
  HighElf: { stats: stepsOf([['intelligence', 1], ['willpower', 1], ['agility', 1], ['strength', -2], ['endurance', -1]]), resistance: EFFECT.disease, lowTolerance: EFFECT.magic | EFFECT.fire | EFFECT.frost | EFFECT.shock, spellPointBonus: 1.0 },
  Khajiit: { stats: stepsOf([['endurance', 1], ['intelligence', 1], ['agility', 1], ['willpower', -2], ['personality', -1]]), abilities: ABILITY.acuteHearing | ABILITY.athleticism },
  Nord: { stats: stepsOf([['endurance', 2], ['strength', 1], ['intelligence', -2], ['willpower', -1]]) },
  Redguard: { stats: stepsOf([['endurance', 1], ['agility', 1], ['speed', 1], ['intelligence', -2], ['willpower', -1]]), resistance: EFFECT.poison | EFFECT.disease, abilities: ABILITY.adrenalineRush },
  WoodElf: { stats: stepsOf([['agility', 2], ['speed', 1], ['endurance', -1], ['strength', -2]]), resistance: EFFECT.disease },
});

/** The CalculateRacialModifiers override (Modern only): level / N by weapon skill and race; to-hit = damage. */
const MODERN_COMBAT = Object.freeze({
  none: stepsOf([['Khajiit', 2]]),
  [SKILLS.ShortBlade]: stepsOf([['Argonian', 2], ['DarkElf', 3], ['Khajiit', 4]]),
  [SKILLS.LongBlade]: stepsOf([['DarkElf', 4], ['Redguard', 3]]),
  [SKILLS.Axe]: stepsOf([['Nord', 3]]),
  [SKILLS.BluntWeapon]: stepsOf([['Nord', 3]]),
  [SKILLS.Archery]: stepsOf([['WoodElf', 3], ['DarkElf', 4]]),
});

const SKILL_NAMES = Object.freeze(Object.keys(SKILLS));
const COMBAT_ROW = Object.freeze({ none: 'HandToHand', [SKILLS.ShortBlade]: 'ShortBlade', [SKILLS.LongBlade]: 'LongBlade', [SKILLS.Axe]: 'Axe', [SKILLS.BluntWeapon]: 'BluntWeapon', [SKILLS.Archery]: 'Archery' });

const empty = () => ({ stats: {}, skills: {}, flags: { resistance: null, immunity: null, lowTolerance: null, criticalWeakness: null, set: true }, abilities: 0, spellPointBonus: 0, waterBreathing: false, combat: {} });

/** The record one ruleset gives one race and gender; `dfu` is the empty record. Stats are already scaled to points. */
export function rulesRecord(ruleset, raceKey, gender) {
  const r = empty();
  r.ruleset = ruleset;
  if (!RACE_KEY_BY_ID[RACES[raceKey]]) return r;
  const step = tune('races.rules.STEP');
  if (ruleset === 'classic') {
    const row = CLASSIC[raceKey][gender === 'female' ? 'female' : 'male'];
    for (const [k, v] of Object.entries(row)) r.stats[k] = v * step;
    return r;
  }
  if (ruleset === 'modern' || ruleset === 'modern-half' || ruleset === 'modern-none') {
    const small = ruleset === 'modern' ? step : ruleset === 'modern-half' ? Math.trunc(step / tune('races.rules.HALF_DIV')) : 0;
    const big = small * tune('races.rules.BIG_STEPS');
    const m = MODERN[raceKey];
    if (small) for (const [k, v] of Object.entries(m.stats)) r.stats[k] = v > 0 ? (v === 2 ? big : small) : (v === -2 ? -big : -small);
    r.flags = { resistance: m.resistance ?? null, immunity: m.immunity ?? null, lowTolerance: m.lowTolerance ?? null, criticalWeakness: null, set: true };
    r.abilities = m.abilities ?? 0;
    r.spellPointBonus = m.spellPointBonus ?? 0;
    r.waterBreathing = !!m.waterBreathing;
    for (const col of COMBAT_SKILLS) { const d = MODERN_COMBAT[col]?.[raceKey]; if (d) r.combat[col] = d; }
    return r;
  }
  if (ruleset === 'tuo') {
    const p = `races.tuo.${raceKey}`;
    for (const k of STAT_KEYS) { const v = tuneOr0(`${p}.stat.${k}`); if (v) r.stats[k] = v; }
    for (const name of SKILL_NAMES) { const v = tuneOr0(`${p}.skill.${name}`); if (v) r.skills[SKILLS[name]] = v; }
    r.flags = { resistance: tune(`${p}.resist`), immunity: tune(`${p}.immune`), lowTolerance: tune(`${p}.lowTolerance`), criticalWeakness: tune(`${p}.criticalWeakness`), set: false };
    r.abilities = tune(`${p}.abilities`);
    r.spellPointBonus = tune(`${p}.magicka`);
    r.waterBreathing = tune(`${p}.waterBreathing`) !== 0;
    for (const col of COMBAT_SKILLS) { const d = tuneOr0(`${p}.combat.${COMBAT_ROW[col]}`); if (d) r.combat[col] = d; }
    return r;
  }
  return r;
}
