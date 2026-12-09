// Monster University 1.0.0 - EnemyMotorEnhancement.cs off the IL, the spell-choosing half: ClassifySpells sorts a
// caster's book into the roles the motor asks for, AnalyzeTargetEffect/GuessImmunity decide whether a spell on a
// given body helps or hurts, and CanCastRangedSpell/CanCastTouchSpell replace DFU's uniform pick with a scored one
// that counts who stands inside an area spell before it is thrown.
import { rangeI } from './rolls.js';
import { successRoll, TARGET } from './spells.js';

/** The first effect's word for a port spell record: the DFU effect keys ClassifySpells compares against. */
const WORD_BY_TYPE = Object.freeze({
  '10,8': 'healHealth', '18,255': 'regenerate', '23,0': 'chameleonNormal', '24,0': 'shadowNormal', '13,0': 'invisibilityNormal',
  '23,1': 'chameleonTrue', '24,1': 'shadowTrue', '13,1': 'invisibilityTrue', '20,255': 'spellAbsorption', '21,255': 'spellReflection',
  '22,255': 'spellResistance', '35,255': 'shield', '25,255': 'slowfall', '14,255': 'levitate', '26,255': 'freeAction',
});
export function effectWordOf(effect) {
  if (!effect) return null;
  if (typeof effect.key === 'string' && effect.key) return effect.key;
  if (effect.type == null || effect.type < 0) return null;
  return WORD_BY_TYPE[`${effect.type},${effect.subType & 0xff}`] ?? null;
}
/** A port spell record (rangeType 0..4) as the classifier's view: its first effect's word and the DFU target flag. */
/** The port's element index (fire 0, cold 1, poison 2, shock 3, magic 4) as the DFU ElementTypes flag GuessImmunity switches on. */
export const elementFlagOf = (element) => [1, 2, 4, 8, 16][element] ?? 16;
export const spellViewOf = (spell, ref = spell) => ({ ref, firstKey: effectWordOf(spell?.effects?.[0]), targetType: [1, 2, 4, 8, 16][spell?.rangeType] ?? 0, elementType: elementFlagOf(spell?.element) });

/** The combat-prep candidates: the three True concealments (Shadow only underground) and the four wards. [IL_36e8-IL_380d] */
export const PREP_KEYS = Object.freeze(['chameleonTrue', 'shadowTrue', 'invisibilityTrue', 'spellAbsorption', 'spellReflection', 'spellResistance', 'shield']);
/** The escapes: the three Normal concealments, Shadow only underground. [IL_362b-IL_36b3] */
export const ESCAPE_KEYS = Object.freeze(['chameleonNormal', 'shadowNormal', 'invisibilityNormal']);
const DUNGEON_ONLY = Object.freeze(['shadowNormal', 'shadowTrue']);

/** EnemyMotorEnhancement::ClassifySpells - one pass over the book, first match wins; one prep spell drawn. [IL_3578] */
export function classifySpells(next, spells, { insideDungeon }) {
  const out = { healSpell: null, healAreaSpell: null, lightSpell: null, slowfallSpell: null, levitateSpell: null, freeActionSpell: null, combatPrepSpell: null,
    escapeSpells: [], rangedAttackSpells: [], rangedAreaAttackSpells: [], touchAttackSpells: [], areaAttackSpells: [] };
  const prep = [];
  for (const s of spells) {
    const k = s.firstKey;
    if (k === 'healHealth' || k === 'regenerate') { out.healSpell = s; continue; }
    if (k === 'healHealthAreaMU') { out.healAreaSpell = s; continue; }
    if (ESCAPE_KEYS.includes(k) && (insideDungeon || !DUNGEON_ONLY.includes(k))) { out.escapeSpells.push(s); continue; }
    if (k === 'enemyMageLightMU') { out.lightSpell = s; continue; }
    if (PREP_KEYS.includes(k) && (insideDungeon || !DUNGEON_ONLY.includes(k))) { prep.push(s); continue; }
    if (k === 'slowfall') { out.slowfallSpell = s; continue; }
    if (k === 'levitate') { out.levitateSpell = s; continue; }
    if (k === 'freeAction') { out.freeActionSpell = s; continue; }
    if (s.targetType === TARGET.SingleTargetAtRange) out.rangedAttackSpells.push(s);
    else if (s.targetType === TARGET.AreaAtRange) out.rangedAreaAttackSpells.push(s);
    else if (s.targetType === TARGET.ByTouch) out.touchAttackSpells.push(s);
    else if (s.targetType === TARGET.AreaAroundCaster) out.areaAttackSpells.push(s);
  }
  if (prep.length) out.combatPrepSpell = prep[rangeI(next, 0, prep.length)];
  return out;
}

export const TEAM_PLAYER_ALLY = 1;
export const ENTITY_PLAYER = 1;
/** DFCareer.Tolerance.Immune. */
export const TOLERANCE_IMMUNE = 1;
/** ElementTypes to the career's tolerance channel. [IL_2c11] */
const TOLERANCE_OF_ELEMENT = Object.freeze({ 1: 'fire', 2: 'frost', 4: 'poison', 8: 'shock', 16: 'magic' });

/**
 * GuessImmunity - an Intelligence roll failed is a coin toss; passed, the caster knows the body's tolerance to the
 * spell's element (3 and any other element read as immune). `body.tolerance` = { fire, frost, poison, shock, magic } as
 * DFCareer.Tolerance values. [IL_2be8]
 */
export function guessImmunity(next, caster, body, spell) {
  if (!successRoll(next, caster.intelligence)) return successRoll(next, 50);
  const channel = TOLERANCE_OF_ELEMENT[spell.elementType];
  if (!channel) return true;
  return (body.tolerance?.[channel] ?? 0) === TOLERANCE_IMMUNE;
}

/**
 * AnalyzeTargetEffect: +1 a body the spell should hit, -1 one it would hurt wrongly, 0 one it cannot touch.
 * `body` = { entityType, team, isHostile (its motor's, null for no motor) , tolerance }. [IL_2b40]
 */
export function analyzeTargetEffect(next, caster, body, spell) {
  const immune = () => guessImmunity(next, caster, body, spell);
  if (caster.team === TEAM_PLAYER_ALLY && body.entityType === ENTITY_PLAYER) return immune() ? 0 : -1;
  if (body.team === caster.team) return immune() ? 0 : -1;
  if (caster.team === TEAM_PLAYER_ALLY) {
    if (body.isHostile === true) return immune() ? 0 : 1;
    return immune() ? 0 : -1;
  }
  return immune() ? 0 : 1;
}

/** The area an attack spell is scored over, and the shooting constants CanCastRangedSpell hands the motor. */
export const AREA_SCORE_RADIUS = 4.3;
export const MISSILE_SPEED = 25.0;
export const MISSILE_RADIUS = 0.45;

/** A scored area spell is taken at 2, or at 1 when there is no single-target spell to fall back on. [IL_290d, IL_2a8a] */
function pickAreaSpell(score, singles) {
  if (score >= 2) return true;
  return score >= 1 && singles.length === 0;
}

/**
 * CanCastRangedSpell - an area spell is scored over everyone within 4.3 of the target, else a single-target one
 * is checked against the target alone; the pick must not already be on the target and needs a clear shot.
 * `view` = { magicka, caster, aroundTarget: [body], target: body, alreadyOnTarget(spell), clearPath() }. Answers
 * the selected spell view or null. [IL_2870]
 */
export function canCastRangedSpell(next, book, view) {
  if (view.magicka <= 0) return null;
  let selected = null;
  if (book.rangedAreaAttackSpells.length > 0) {
    const spell = book.rangedAreaAttackSpells[rangeI(next, 0, book.rangedAreaAttackSpells.length)];
    let score = 0;
    for (const body of view.aroundTarget) score += analyzeTargetEffect(next, view.caster, body, spell);
    if (pickAreaSpell(score, book.rangedAttackSpells)) selected = spell;
  }
  if (!selected && book.rangedAttackSpells.length > 0) {
    const spell = book.rangedAttackSpells[rangeI(next, 0, book.rangedAttackSpells.length)];
    if (analyzeTargetEffect(next, view.caster, view.target, spell) === 1) selected = spell;
  }
  if (!selected) return null;
  if (view.alreadyOnTarget(selected)) return null;
  if (!view.clearPath()) return null;
  return selected;
}

/**
 * CanCastTouchSpell - an area-around-caster spell is scored over everyone within 4.3 of the caster but the caster,
 * else a touch spell against the target; no clear-path term. [IL_29e8]
 */
export function canCastTouchSpell(next, book, view) {
  if (view.magicka <= 0) return null;
  let selected = null;
  if (book.areaAttackSpells.length > 0) {
    const spell = book.areaAttackSpells[rangeI(next, 0, book.areaAttackSpells.length)];
    let score = 0;
    for (const body of view.aroundCaster) { if (body.isSelf) continue; score += analyzeTargetEffect(next, view.caster, body, spell); }
    if (pickAreaSpell(score, book.touchAttackSpells)) selected = spell;
  }
  if (!selected && book.touchAttackSpells.length > 0) {
    const spell = book.touchAttackSpells[rangeI(next, 0, book.touchAttackSpells.length)];
    if (analyzeTargetEffect(next, view.caster, view.target, spell) === 1) selected = spell;
  }
  if (!selected) return null;
  if (view.alreadyOnTarget(selected)) return null;
  return selected;
}

/** TryCastEscapeSpell's pick: the last escape spell, unless a Shadow one is found while the player stands in darkness. [IL_2ee0] */
export function pickEscapeSpell(book, { isMagicallyConcealed, playerInDarkness }) {
  if (isMagicallyConcealed) return null;
  if (!book.escapeSpells.length) return null;
  let pick = null;
  for (const s of book.escapeSpells) {
    pick = s;
    if (String(s.firstKey ?? '').startsWith('shadow') && playerInDarkness) break;
  }
  return pick;
}

/** IsSpellActive: any live bundle whose first effect's word is the spell's. [IL_3520] */
export const isSpellActive = (activeWords, spell) => !!spell && activeWords.includes(spell.firstKey);
