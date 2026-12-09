// MB-L4b phase 3 - the spawn hook: Monster University's four passes laid on a freshly built enemy, behind the pack's
// ruleset row and its first-person-lighting peer. `adjustEnemy` is the law; this file is the glue that reads the
// port's entity and writes the patch back, and answers the acts a host owns (equip, give, unequip). The one-line call
// sites (exteriorFoes.js, dungeonContext.js, cityGuards.js after makeEnemyEntity + spawnEnemyLoot) are WIRE-7's.
import { fplOn } from '../../../combat/fplTint.js';
import { spellPointMultiplier } from '../../../systems/chargen.js';
import { careerTolerance, EFFECT_FLAGS } from '../../../systems/spellcast.js';
import { muFeature, tune } from './muTunables.js';
import { adjustEnemy, patchBasics } from './spawn.js';
import { senseValues } from './senses.js';
import { muSpellRecord } from './spells.js';
import { STAT_COUNT, SKILL } from './tables.js';
import { muCareerMasks } from './muEquipActs.js';

/** The pack runs on its ruleset row, and only with its peer on (the manifest's IsOptional=false). */
export const muOn = (read = tune) => read('monster_university.enabled') === 1 && fplOn();

const STAT_NAMES = Object.freeze(['strength', 'intelligence', 'willpower', 'agility', 'endurance', 'personality', 'speed', 'luck']);
/** DFCareer.Tolerance numbers out of the four CFG bytes, GetTolerance's precedence. */
const TOLERANCE_NUMBER = Object.freeze({ Normal: 0, Immune: 1, Resistant: 2, LowTolerance: 3, CriticalWeakness: 4 });
export function toleranceChannels(career) {
  const of = (flag) => TOLERANCE_NUMBER[careerTolerance(career ?? {}, flag)];
  return { fire: of(EFFECT_FLAGS.Fire), frost: of(EFFECT_FLAGS.Frost), poison: of(EFFECT_FLAGS.Poison), shock: of(EFFECT_FLAGS.Shock), magic: of(EFFECT_FLAGS.Magic), disease: of(EFFECT_FLAGS.Disease), paralysis: of(EFFECT_FLAGS.Paralysis) };
}
const PATCH_FLAG = Object.freeze({ disease: EFFECT_FLAGS.Disease, paralysis: EFFECT_FLAGS.Paralysis, poison: EFFECT_FLAGS.Poison });
/** DFCareer's tolerance setter: the flag leaves every byte and lands in the immunity one. */
export function applyCareerPatch(career, patch) {
  const c = { ...career };
  for (const [channel, flag] of Object.entries(PATCH_FLAG)) {
    if (patch[channel] !== 1) continue;
    for (const k of ['resistanceFlags', 'lowToleranceFlags', 'criticalWeaknessFlags']) c[k] = (c[k] ?? 0) & ~flag;
    c.immunityFlags = (c.immunityFlags ?? 0) | flag;
  }
  if (patch.damageFromHolyPlaces) c.damageFromHolyPlaces = true;
  return c;
}

/** GetMiscSkills: every skill not in the career's three lists. */
export function miscSkillsOf(career) {
  const listed = new Set([...(career.primarySkills ?? []), ...(career.majorSkills ?? []), ...(career.minorSkills ?? [])]);
  const out = [];
  for (let s = 0; s < 35; s++) if (!listed.has(s)) out.push(s);
  return out;
}

/**
 * The spawn view over the port's entity. `deps` = { career, loadId, items, equipped(slot), equipSlotOf(item),
 * handsOf(item), playerLevel, languageSkill, loadInProgress, unleveled }.
 */
export function muSpawnView(entity, mobileType, deps) {
  const career = deps.career ?? entity.career ?? {};
  const isClass = mobileType >= 128;
  return {
    loadId: deps.loadId ?? 0,
    id: mobileType,
    entityType: isClass ? 5 : 4,
    level: entity.level,
    stats: STAT_NAMES.map((n) => entity.stats?.[n] ?? 50),
    skillLists: { primary: career.primarySkills ?? [], major: career.majorSkills ?? [], minor: career.minorSkills ?? [], misc: isClass ? miscSkillsOf(career) : [] },
    castsMagic: entity.basics?.castsMagic === true,
    languageSkill: deps.languageSkill ?? -1,
    baseSkill: typeof entity.skills === 'number' ? entity.skills : 0,
    career: { ...career, ...muCareerMasks(career), spellPointMultiplierValue: spellPointMultiplier(career.abilityFlagsAndSpellPointsBitfield ?? 0), spellAbsorption: (career.spellAbsorptionFlags ?? 0) !== 0 },   // MB-L4c: CanEquip's four masks off the CFG bitfields (the view carried none and every career could wear anything)
    team: entity.mobileTeam ?? entity.team,
    bloodIndex: entity.basics?.bloodIndex ?? 0,
    equipment: { items: deps.items ?? entity.items ?? [], equipped: deps.equipped ?? (() => null), equipSlotOf: deps.equipSlotOf ?? (() => -1), handsOf: deps.handsOf ?? (() => 1), playerLevel: deps.playerLevel ?? entity.level },
    loadInProgress: deps.loadInProgress === true,
    unleveled: deps.unleveled === true,
  };
}

/** The spawn patch written onto the entity; the equipment acts are answered for the host. Null when the pack is off. */
export function muAdjustSpawn(entity, mobileType, deps, read = tune) {
  if (!muOn(read)) return null;
  const view = muSpawnView(entity, mobileType, deps);
  const patch = adjustEnemy(view, deps.next ?? null);
  if (muFeature('Stats', read)) entity.stats = Object.fromEntries(STAT_NAMES.map((n, i) => [n, patch.stats[i]]));
  if (muFeature('Skills', read)) {
    entity.skillOverrides = { ...(entity.skillOverrides ?? {}) };
    for (const [s, v] of patch.skills) entity.skillOverrides[s] = v;
  }
  if (patch.maxMagicka != null && muFeature('Spells', read)) {
    entity.maxMagicka = patch.maxMagicka;
    if (patch.magicka != null) entity.magicka = patch.magicka;
  }
  if (patch.spells && muFeature('Spells', read)) {
    const resolved = patch.spells.spells.map((e) => (e.kind === 'mu' ? muSpellRecord(e.key) : deps.spellsByIndex?.get(e.id) ?? null));
    const kept = resolved.filter((s) => s);
    entity.spells = patch.spells.rebuild ? kept : [...(entity.spells ?? []), ...kept];
  }
  entity.career = applyCareerPatch(entity.career ?? {}, patch.career);
  entity.muPassiveSpecials = patch.passiveSpecials;
  if (muFeature('Senses', read)) entity.muSenses = senseValues(mobileType, deps.dfuSightRadius ?? undefined);
  return { equipment: muFeature('Equipment', read) ? patch.equipment : null, stats: patch.stats, skills: patch.skills, spells: patch.spells };
}

/** ModifyEnemyAnimations at the table: the row with the mod's repaint when the pack is on. */
export const muBasics = (mobileType, basics, read = tune) => (muOn(read) && muFeature('Motor', read) ? patchBasics(mobileType, basics) : basics);

export { SKILL, STAT_COUNT };
