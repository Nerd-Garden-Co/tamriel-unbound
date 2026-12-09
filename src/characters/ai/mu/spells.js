// Monster University 1.0.0 - Spells.cs off the IL (Spells::Adjust, RebuildSpellbook, the eight Add*Spells builders,
// GetClassicSpell and the five bundles the .cctor builds). A class enemy's vanilla spellbook (one of seven level-indexed
// lists) is thrown away and rebuilt from the schools it is actually skilled in; a lich may learn one more; the five
// named bundles are the mod's own spells, three of them the "True" concealments vanilla never hands an enemy.
import { rangeI } from './rolls.js';

/** Dice100.SuccessRoll: Random.Range(1, 101) <= chance - the draw is spent even at 0 or 100. */
export const successRoll = (next, chance) => rangeI(next, 1, 101) <= chance;

/** The Unleveled Spells mod the rebuild looks for by GUID [IL_1171]; the port vendors no such pack, so a host says false. */
export const UNLEVELED_SPELLS_GUID = 'eb8c0317-b8ab-4679-bf61-1eaaff77a1f3';
/** A school's spells are only rolled once its permanent skill is this high. [IL_11b7] */
export const SCHOOL_SKILL_FLOOR = 25;
/** MobileEnemy ids the Adjust and the builders name. */
export const LICH_ID = 32;
export const ANCIENT_LICH_ID = 33;
export const HEALER_ID = 132;
/** The team the mage light is rolled for. [IL_17b2] */
export const MAGE_LIGHT_TEAM = 19;
/** The rebuild walks MagicSkills in its HashSet's insertion order. [IL_1bb0] */
export const MAGIC_SKILL_WALK = Object.freeze([25, 22, 24, 27, 23, 26]);
export const SCHOOL = Object.freeze({ Destruction: 22, Restoration: 23, Illusion: 24, Alteration: 25, Thaumaturgy: 26, Mysticism: 27 });

const classic = (id) => Object.freeze({ kind: 'classic', id });
const mu = (key) => Object.freeze({ kind: 'mu', key });

/** DFU TargetTypes flags and ElementTypes the bundles carry. */
export const TARGET = Object.freeze({ CasterOnly: 1, ByTouch: 2, SingleTargetAtRange: 4, AreaAroundCaster: 8, AreaAtRange: 16 });
export const ELEMENT_MAGIC = 16;

/** The five bundles Spells::.cctor builds, field by field. [IL_1bea-IL_1efd] */
export const MU_SPELLS = Object.freeze({
  chameleonTrue: Object.freeze({ name: 'Chameleon True', targetType: TARGET.CasterOnly, elementType: ELEMENT_MAGIC, icon: 0, effect: Object.freeze({ key: 'chameleonTrue', type: 23, subType: 1, durationBase: 1, durationPlus: 1, durationPerLevel: 1 }) }),
  shadowTrue: Object.freeze({ name: 'Shadow True', targetType: TARGET.CasterOnly, elementType: ELEMENT_MAGIC, icon: 0, effect: Object.freeze({ key: 'shadowTrue', type: 24, subType: 1, durationBase: 1, durationPlus: 1, durationPerLevel: 1 }) }),
  invisibilityTrue: Object.freeze({ name: 'Invisibility True', targetType: TARGET.CasterOnly, elementType: ELEMENT_MAGIC, icon: 0, effect: Object.freeze({ key: 'invisibilityTrue', type: 13, subType: 1, durationBase: 1, durationPlus: 1, durationPerLevel: 1 }) }),
  healArea: Object.freeze({ name: 'Healing Aura', targetType: TARGET.AreaAroundCaster, elementType: ELEMENT_MAGIC, icon: 13, effect: Object.freeze({ key: 'healHealthAreaMU', type: -1, subType: -1, magnitudeBaseMin: 2, magnitudeBaseMax: 5, magnitudePlusMin: 1, magnitudePlusMax: 5, magnitudePerLevel: 1 }) }),
  mageLight: Object.freeze({ name: 'Magical Light', targetType: TARGET.CasterOnly, elementType: ELEMENT_MAGIC, icon: 0, effect: Object.freeze({ key: 'enemyMageLightMU', type: -1, subType: -1, durationBase: 1, durationPlus: 1, durationPerLevel: 1 }) }),
});

/** Spells::AddAlterationSpells. [IL_12b0] */
export function alterationSpells(next, v, { destruction }) {
  const out = [];
  if (v > 35 && successRoll(next, 70)) out.push(classic(37));
  if (v > 70 && successRoll(next, 50)) out.push(classic(17));
  if (v > 74 && successRoll(next, 50)) out.push(classic(50));
  if (v > 82 && destruction > 82 && successRoll(next, 50)) out.push(classic(34));
  return out;
}
/** Spells::AddUnleveledAlterationSpells. [IL_133c] */
export function unleveledAlterationSpells(next, v, { destruction }) {
  const out = [];
  if (v > 33 && successRoll(next, 70)) out.push(classic(37));
  if (v > 50 && successRoll(next, 40)) out.push(classic(50));
  if (v > 57 && successRoll(next, 50)) out.push(classic(17));
  if (v > 62 && destruction > 62 && successRoll(next, 50)) out.push(classic(34));
  return out;
}
/** Spells::AddDestructionSpells. [IL_13c8] */
export function destructionSpells(next, v) {
  const out = [];
  for (const [floor, chance, id] of [[30, 65, 3], [37, 65, 8], [40, 65, 7], [50, 60, 14], [55, 60, 31], [60, 40, 53], [65, 45, 25], [70, 45, 16], [70, 40, 29], [80, 45, 20]]) {
    if (v > floor && successRoll(next, chance)) out.push(classic(id));
  }
  return out;
}
/** Spells::AddUnleveledDestructionSpells - banded by skill; past 85 four independent rolls; 100 exactly one more. [IL_14e0] */
export function unleveledDestructionSpells(next, v) {
  const out = [];
  if (v < 43) {
    if (successRoll(next, 70)) out.push(classic(102));
    else if (successRoll(next, 70)) out.push(classic(3));
  }
  for (const [lo, hi, chance, id] of [[34, 60, 65, 8], [35, 49, 40, 101], [45, 56, 65, 33], [45, 75, 40, 53], [48, 73, 65, 25], [49, 84, 60, 16], [49, 80, 60, 121], [51, 86, 65, 29], [57, 76, 65, 7], [58, 77, 65, 31]]) {
    if (v > lo && v < hi && successRoll(next, chance)) out.push(classic(id));
  }
  if (v > 62 && successRoll(next, 70)) out.push(classic(118));
  if (v > 65 && v < 88 && successRoll(next, 60)) out.push(classic(107));
  if (v > 71 && v < 90 && successRoll(next, 50)) out.push(classic(52));
  if (v > 75 && successRoll(next, 65)) out.push(classic(14));
  if (v > 75 && successRoll(next, 50)) out.push(classic(104));
  if (v > 85) for (const id of [113, 111, 20, 110]) if (successRoll(next, 65)) out.push(classic(id));
  if (v === 100 && successRoll(next, 40)) out.push(classic(32));
  return out;
}
/** Spells::AddIllusionSpells - the same list leveled or not. [IL_176c] */
export function illusionSpells(next, v, { team }) {
  const out = [];
  if (v > 30 && successRoll(next, 50)) out.push(classic(45));
  if (v > 30 && successRoll(next, 50)) out.push(classic(44));
  if (v > 40 && team === MAGE_LIGHT_TEAM && successRoll(next, 60)) out.push(mu('mageLight'));
  if (v > 45 && successRoll(next, 40)) out.push(classic(6));
  if (v > 50 && successRoll(next, 40)) out.push(mu('shadowTrue'));
  if (v > 55 && successRoll(next, 40)) out.push(mu('chameleonTrue'));
  if (v > 70 && successRoll(next, 40)) out.push(mu('invisibilityTrue'));
  return out;
}
/** Spells::AddMysticismSpells - the roll is spent before the Healer is turned away. [IL_1831] */
export function mysticismSpells(next, v, { id }) {
  if (v > 60 && successRoll(next, 40) && id !== HEALER_ID) return [classic(23)];
  return [];
}
/** Spells::AddRestorationSpells - a failed roll at the high heal falls through to the low one. [IL_186c] */
export function restorationSpells(next, v, { id, spellAbsorption }) {
  const out = [];
  if (v > 30 && successRoll(next, v + 10)) out.push(classic(10));
  if (v > 47 && id === HEALER_ID) out.push(mu('healArea'));
  if (v > 70 && successRoll(next, v - 20)) out.push(classic(24));
  else if (v > 35 && successRoll(next, v - 20)) out.push(classic(97));
  if (!spellAbsorption && v > 81 && successRoll(next, 40)) out.push(classic(47));
  return out;
}
/** Spells::AddUnleveledRestorationSpells - the Healer's own ladder, then everyone else's; a failed roll falls on. [IL_191c] */
export function unleveledRestorationSpells(next, v, { id, spellAbsorption }) {
  const out = [];
  if (v > 35 && successRoll(next, v)) out.push(classic(10));
  if (id === HEALER_ID) {
    if (v < 55) out.push(classic(97));
    else if (v < 80 && successRoll(next, 50)) out.push(classic(24));
    else if (v < 80) out.push(classic(103));
    else out.push(classic(64));
    if (v > 47 && successRoll(next, v)) out.push(mu('healArea'));
  } else if (v > 35 && v < 55 && successRoll(next, v)) out.push(classic(97));
  else if (v > 54 && v < 80 && successRoll(next, v - 10)) out.push(classic(103));
  else if (v > 79 && successRoll(next, v - 35)) out.push(classic(64));
  if (!spellAbsorption && v > 81 && successRoll(next, 40)) out.push(classic(47));
  return out;
}
/** Spells::AddThaumaturgySpells. [IL_1a4c] */
export function thaumaturgySpells(next, v) {
  const out = [];
  for (const [floor, chance, id] of [[50, 60, 4], [75, 40, 39], [87, 60, 22], [93, 50, 46]]) if (v > floor && successRoll(next, chance)) out.push(classic(id));
  return out;
}
/** Spells::AddUnleveledThaumaturgySpells - its tail (v > 60, 40%, spell 30) sits after the ret and never runs. [IL_1ac4] */
export function unleveledThaumaturgySpells(next, v) {
  const out = [];
  for (const [floor, chance, id] of [[50, 60, 4], [70, 40, 39], [82, 60, 22], [90, 40, 46]]) if (v > floor && successRoll(next, chance)) out.push(classic(id));
  return out;
}

/** The school builder for one skill, leveled or unleveled; Illusion and Mysticism have one builder either way. [IL_11c5, IL_1224] */
export function schoolSpells(next, skill, v, view) {
  const u = view.unleveled === true;
  switch (skill) {
    case SCHOOL.Destruction: return u ? unleveledDestructionSpells(next, v) : destructionSpells(next, v);
    case SCHOOL.Restoration: return u ? unleveledRestorationSpells(next, v, view) : restorationSpells(next, v, view);
    case SCHOOL.Illusion: return illusionSpells(next, v, view);
    case SCHOOL.Alteration: return u ? unleveledAlterationSpells(next, v, view) : alterationSpells(next, v, view);
    case SCHOOL.Thaumaturgy: return u ? unleveledThaumaturgySpells(next, v) : thaumaturgySpells(next, v);
    case SCHOOL.Mysticism: return mysticismSpells(next, v, view);
    default: return [];
  }
}

/**
 * Spells::RebuildSpellbook - the book emptied, then each school in the walk's order whose permanent skill is 25 or
 * more adds its rolls. `view` = { id, team, skills: (skillId) => permanent value, spellAbsorption, unleveled }. [IL_116c]
 */
export function rebuildSpellbook(next, view) {
  const out = [];
  const destruction = view.skills(SCHOOL.Destruction);
  for (const skill of MAGIC_SKILL_WALK) {
    const v = view.skills(skill);
    if (v < SCHOOL_SKILL_FLOOR) continue;
    out.push(...schoolSpells(next, skill, v, { ...view, destruction }));
  }
  return out;
}

/** Spells::Adjust - a class enemy's book is rebuilt; a lich may learn classic 4, one roll each. [IL_1100] */
export function adjustSpells(next, view) {
  if (view.entityType === 5) return { rebuild: true, spells: rebuildSpellbook(next, view) };
  if (view.id === LICH_ID && successRoll(next, 50)) return { rebuild: false, spells: [classic(4)] };
  if (view.id === ANCIENT_LICH_ID && successRoll(next, 75)) return { rebuild: false, spells: [classic(4)] };
  return { rebuild: false, spells: [] };
}

/** The port's element index (fire 0, cold 1, poison 2, shock 3, magic 4) and rangeType (0..4) for a DFU bundle. */
export const elementIndexOf = (elementType) => ({ 1: 0, 2: 1, 4: 2, 8: 3, 16: 4 })[elementType] ?? 4;
export const rangeTypeOf = (targetType) => ({ 1: 0, 2: 1, 4: 2, 8: 3, 16: 4 })[targetType] ?? 0;

/** DFU's EffectSettings names onto the port's SPELLS.STD record names - rollDuration reads durationMod, effectMagnitude
 *  magnitudeBaseLow/High + magnitudeLevelBase/High (MB-L4c: the record carried the mod's names and every duration
 *  rolled NaN, so no True concealment and no light ever landed). */
export const PORT_EFFECT_FIELD = Object.freeze({ durationPlus: 'durationMod', magnitudeBaseMin: 'magnitudeBaseLow', magnitudeBaseMax: 'magnitudeBaseHigh', magnitudePlusMin: 'magnitudeLevelBase', magnitudePlusMax: 'magnitudeLevelHigh' });
export function portEffectOf(settings) {
  const out = {};
  for (const [k, v] of Object.entries(settings)) out[PORT_EFFECT_FIELD[k] ?? k] = v;
  return out;
}

/** One of the five bundles as a spell record of the port's own shape, for a host that resolves `{ kind: 'mu' }`. */
export function muSpellRecord(key) {
  const b = MU_SPELLS[key];
  if (!b) return null;
  const { key: effectKey, ...e } = b.effect;
  return { name: b.name, element: elementIndexOf(b.elementType), rangeType: rangeTypeOf(b.targetType), icon: b.icon, index: -1, mu: key, effects: [{ ...portEffectOf(e), key: effectKey }] };
}
