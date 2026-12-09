// @ts-check
// the race rules LAW - Races Redone 1.3.7's OnStartGame applied ONCE at the
// end of character creation (the stat deltas onto the permanent stats with the mod's clamp and its two popups, the
// skill deltas the Tamriel Unbound ruleset adds), recorded on the entity as `raceRules`; and the LIVE parts every
// reader re-derives from the recorded ruleset: the race template's flags, the career abilities, the spell-point
// addend, the combat fractions, water breathing. The entity's `raceRules.ruleset` is the authority after creation,
// never the setting - a character keeps the rules it was made under.
import { RACES, raceById, raceByKey } from '../races.js';
import { SKILL_COUNT } from '../skills.js';
import { tune } from './raceTunables.js';
import { rulesRecord, RULESETS, STAT_KEYS, RACE_KEY_BY_ID, COMBAT_SKILLS } from './raceRuleSets.js';

export { RULESETS, STAT_KEYS, COMBAT_SKILLS };
export const DEFAULT_RULESET = 'tuo';
/** The popups the mod's SetAttributes / KillDumbPlayer show, as notice keys. */
export const NOTICE = Object.freeze({ overMax: 'overMax', zeroed: 'zeroed' });

const raceKeyOf = (entity) => RACE_KEY_BY_ID[entity?.raceId] ?? raceByKey(entity?.race)?.key ?? null;
const genderOf = (entity) => (entity?.gender === 'female' ? 'female' : 'male');

/** The pure record: what `ruleset` gives a race and a gender (stats in points, skills by id, the live parts). */
export function raceRulesFor(ruleset, raceId, gender) {
  const key = RACE_KEY_BY_ID[raceId];
  if (!key || !RULESETS.includes(ruleset)) return rulesRecord('dfu', 'Breton', 'male');
  return rulesRecord(ruleset, key, gender);
}

/** The record the entity was made under (its recorded ruleset), or null when it carries none / is `dfu`. */
export function entityRaceRules(entity) {
  const ruleset = entity?.raceRules?.ruleset;
  if (!ruleset || ruleset === 'dfu') return null;
  const key = raceKeyOf(entity);
  return key ? rulesRecord(ruleset, key, genderOf(entity)) : null;
}

/** SetAttributes' tail: over MaxStatValue is cut to it (one popup), at or under 0 is only told (the mod kills nobody);
 *  `races.rules.ZERO_KILLS` 1 turns the second into a refusal the caller reads. */
function clampStats(stats, notices) {
  const maxStat = tune('races.rules.MAX_STAT');
  if (STAT_KEYS.some((k) => stats[k] > maxStat)) notices.push(NOTICE.overMax);
  for (const k of STAT_KEYS) if (stats[k] > maxStat) stats[k] = maxStat;
  if (STAT_KEYS.some((k) => stats[k] <= 0)) notices.push(NOTICE.zeroed);
}

/** The whole OnStartGame onto a built character, once: the permanent stats, the skills, the record, the live parts,
 *  the magicka refill where the ruleset raises it. Returns the notices; a second call is a no-op. */
export function applyRaceRules(entity, ruleset = DEFAULT_RULESET) {
  const notices = [];
  if (!entity || entity.raceRules?.applied) return notices;
  const key = raceKeyOf(entity);
  const rules = key && RULESETS.includes(ruleset) ? rulesRecord(ruleset, key, genderOf(entity)) : rulesRecord('dfu', 'Breton', 'male');
  const statMods = {};
  for (const [k, d] of Object.entries(rules.stats)) { entity.stats[k] = (entity.stats[k] ?? 0) + d; statMods[k] = d; }
  if (Object.keys(statMods).length) clampStats(entity.stats, notices);
  const skillMods = new Array(SKILL_COUNT).fill(0);
  if (Object.keys(rules.skills).length && Array.isArray(entity.skills)) {
    const floor = tune('races.tuo.SKILL_FLOOR');
    const cap = tune('races.tuo.SKILL_CAP');
    for (const [id, d] of Object.entries(rules.skills)) {
      const i = Number(id);
      const before = entity.skills[i] ?? 0;
      const after = Math.min(cap, Math.max(floor, before + d));
      entity.skills[i] = after;
      skillMods[i] = after - before;
    }
  }
  entity.raceRules = { ruleset: rules.ruleset, applied: true, statMods, skillMods, notices: [...notices] };
  installRaceRules(entity);
  if (rules.spellPointBonus) entity.magicka = entity.maxMagicka;
  if (notices.includes(NOTICE.zeroed) && tune('races.rules.ZERO_KILLS')) notices.push('refused');
  return notices;
}

/** The live parts onto a character that carries a record (a load, or right after apply): the effective race
 *  template the magic readers take first, the career's ability bits. Idempotent. */
export function installRaceRules(entity) {
  const rules = entityRaceRules(entity);
  if (!rules) return false;
  entity.raceTemplate = effectiveRaceTemplate(entity);
  if (entity.career && rules.abilities) entity.career.abilityFlagsAndSpellPointsBitfield = (entity.career.abilityFlagsAndSpellPointsBitfield ?? 0x1000) | rules.abilities;
  return true;
}

/** The birth race template with the ruleset's flags: Modern SETS a field it names (the mod writes the field), the
 *  Tamriel Unbound ruleset ORs its masks onto Daggerfall's own; `specialAbilities` carries the career abilities so the
 *  sheet lists them under the race. */
export function effectiveRaceTemplate(entity) {
  const base = raceById(entity?.raceId) ?? raceByKey(entity?.race) ?? raceById(RACES.Breton);
  const rules = entityRaceRules(entity);
  if (!rules) return base;
  const f = rules.flags;
  return Object.freeze({
    ...base,
    resistanceFlags: flagField(base.resistanceFlags, f.resistance, f.set),
    immunityFlags: flagField(base.immunityFlags, f.immunity, f.set),
    lowToleranceFlags: flagField(base.lowToleranceFlags, f.lowTolerance, f.set),
    criticalWeaknessFlags: flagField(base.criticalWeaknessFlags, f.criticalWeakness, f.set),
    specialAbilities: (base.specialAbilities ?? 0) | rules.abilities,
  });
}
const flagField = (baseBits, ruleBits, set) => (ruleBits == null ? baseBits : set ? ruleBits : (baseBits | ruleBits));

/** The CalculateRacialModifiers override: `{ damageMod, toHitMod }` for the recorded ruleset's table, or null when
 *  the character carries no override (dfu, classic) so DFU's own fractions stand. `weaponSkillId` null = no weapon. */
export function raceCombatMods(attacker, weaponSkillId) {
  const rules = entityRaceRules(attacker);
  if (!rules || rules.ruleset === 'classic') return null;
  const col = weaponSkillId == null ? 'none' : weaponSkillId;
  const div = rules.combat[col];
  const n = div ? Math.trunc((attacker.level ?? 1) / div) : 0;
  return { damageMod: n, toHitMod: n };
}

/** The addend to the career's spell-point multiplier (Breton +0.5, High Elf +1.0 under Modern/TUO). */
export const raceSpellPointBonus = (entity) => entityRaceRules(entity)?.spellPointBonus ?? 0;
/** The Argonian's breath under Modern/TUO: never drains (the mod refills it every frame while submerged). */
export const raceWaterBreathing = (entity) => entityRaceRules(entity)?.waterBreathing ?? false;
/** The career ability bits the ruleset grants the race. */
export const raceAbilityBits = (entity) => entityRaceRules(entity)?.abilities ?? 0;

/** The design's table as rows, one per race: what a reader (the chargen race screen, ER-6, M2-11) shows or reads. */
export function raceRulesSummary(ruleset = DEFAULT_RULESET, gender = 'male') {
  return Object.keys(RACES).map((key) => {
    const r = rulesRecord(ruleset, key, gender);
    return Object.freeze({ race: key, raceId: RACES[key], ...r });
  });
}
