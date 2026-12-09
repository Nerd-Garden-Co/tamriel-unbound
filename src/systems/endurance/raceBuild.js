// @ts-check
// ER-6 (design "Race and build matter"; ENDURANCE-PLAN default 13): the race build rides on M2-10's rows. The stat
// deltas a race carries are RACES-DESIGN.md's `raceRulesFor` record (already baked into the character at chargen); the
// mode adds three rows a race brings to the saddle - its body weight (Khajiit and Bosmer natural featherweights, Nords
// carrying weight), the Yokudan Horsemanship bonus, and the shortcut tier its people swim. The law takes the record as
// data so the Rust twin needs nothing of tuo-entity; `raceBuildFor` is the JS door over M2-10's reader.
import { tune } from './riderTunables.js';
import { riderWeightKg, weightDivision, ATTRIBUTES } from './riderAttributes.js';
import { raceRulesFor } from '../races/raceRules.js';

export const RACE_KEYS = Object.freeze(['Breton', 'Redguard', 'Nord', 'DarkElf', 'HighElf', 'WoodElf', 'Khajiit', 'Argonian']);
export const ARMOURS = Object.freeze(['none', 'leather', 'chain', 'plate']);

/** @typedef {{ stats?: Record<string, number>, skills?: Record<string, number>, ruleset?: string }} RaceRecord */

/** The race key of a Daggerfall race id (1 Breton .. 8 Argonian), else null. */
export const raceKeyOf = (raceId) => RACE_KEYS[(Number.isInteger(raceId) ? raceId : 0) - 1] ?? null;

/** The mode's three rows for a race (an unknown race reads Breton's). */
export function raceModeRows(raceKey) {
  const k = RACE_KEYS.includes(raceKey) ? raceKey : 'Breton';
  return { bodyKg: tune(`endurance.build.${k}.BODY_KG`), horsemanship: tune(`endurance.build.${k}.HORSEMANSHIP`), swimTier: tune(`endurance.build.${k}.SWIM_TIER`) };
}

/** The armour's weight by its class, the kit's on top. */
export const armourKg = (armour) => tune(`endurance.build.ARMOUR_KG.${ARMOURS.includes(armour) ? armour : 'none'}`);

/**
 * What a race brings to the saddle: its body and the division it rides in with the armour chosen, the Horsemanship
 * start, the swim tier, and the mode attributes' deltas read off M2-10's record (the character already carries them).
 * @param {number} raceId @param {RaceRecord|null} record @param {{ armour?: string }} [o]
 */
export function raceBuildEffects(raceId, record, o = {}) {
  const key = raceKeyOf(raceId);
  const rows = raceModeRows(key ?? 'Breton');
  const kg = riderWeightKg({ bodyKg: rows.bodyKg, armourKg: armourKg(o.armour), kitKg: tune('endurance.build.KIT_KG') });
  const deltas = {};
  for (const a of ATTRIBUTES) deltas[a] = Number.isFinite(record?.stats?.[a]) ? /** @type {number} */ (record?.stats?.[a]) : 0;
  const carries = weightDivision(kg) === 'heavy';
  return { race: key, ruleset: record?.ruleset ?? 'dfu', bodyKg: rows.bodyKg, riderKg: kg, division: weightDivision(kg), naturalFeather: weightDivision(riderWeightKg({ bodyKg: rows.bodyKg })) === 'feather', carriesWeight: carries, horsemanship: rows.horsemanship, swimTier: rows.swimTier, deltas };
}

/** The door over M2-10: the record for a ruleset, race and gender, then the effects. */
export const raceBuildFor = (ruleset, raceId, gender, o = {}) => raceBuildEffects(raceId, raceRulesFor(ruleset, raceId, gender), o);

/** Can the race swim a shortcut of this tier on its own (Argonians the Tier-4 ones)? */
export const swimsTier = (raceId, tier) => raceModeRows(raceKeyOf(raceId) ?? 'Breton').swimTier >= Math.max(0, Number.isFinite(tier) ? tier : 0);
