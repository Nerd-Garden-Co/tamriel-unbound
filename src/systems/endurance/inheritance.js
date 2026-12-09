// @ts-check
// ER-1 (design "Inheritance rules"): a foal's core is the dam's 35 %, the sire's 35 %, a random one otherwise; the
// streak is the other parent's core 60 % of the time; a Calming Stone held by one parent forces that parent's; each
// parent quirk passes at 50 %, 90 % when both carry it; a parent's skill may land in the fifth slot; legendary traits
// never pass. Life shapes the rest: a foal handled daily steps toward Willing, a yearling left wild toward Nervous.
// Every draw comes off a seeded stream so both trees roll the same foal.
import { tune } from './husbandryTunables.js';
import { stream } from './seedStream.js';
import { CORES, TEMPER_SCALE } from './temperament.js';
import { addQuirk } from './quirks.js';

/** One step along the scale toward Willing or Nervous; off the scale's ends it stays. */
export function stepToward(core, toward) {
  const i = TEMPER_SCALE.indexOf(core);
  if (i < 0) return core;
  const j = toward === 'willing' ? Math.max(0, i - 1) : toward === 'nervous' ? Math.min(TEMPER_SCALE.length - 1, i + 1) : i;
  return TEMPER_SCALE[j];
}

/** @typedef {{ core: string, streak?: string|null, quirks?: readonly string[], skills?: readonly string[], stone?: boolean }} Parent */

/** The core and where it came from. @param {Parent} dam @param {Parent} sire */
export function inheritCore(dam, sire, seedKey) {
  if (dam.stone && !sire.stone) return { core: dam.core, from: 'stone-dam' };
  if (sire.stone && !dam.stone) return { core: sire.core, from: 'stone-sire' };
  if (dam.stone && sire.stone) return { core: dam.core, from: 'stone-dam' };
  const draw = stream(seedKey, 'core');
  const r = draw();
  if (r < tune('endurance.inherit.CORE_FROM_DAM')) return { core: dam.core, from: 'dam' };
  if (r < tune('endurance.inherit.CORE_FROM_DAM') + tune('endurance.inherit.CORE_FROM_SIRE')) return { core: sire.core, from: 'sire' };
  return { core: CORES[Math.min(CORES.length - 1, Math.floor(draw() * CORES.length))], from: 'random' };
}

/** The streak: the other parent's core at STREAK_CHANCE, else none; a streak equal to the core is none. When the core
 *  was no parent's, the "other" parent is a coin. @param {Parent} dam @param {Parent} sire */
export function inheritStreak(core, from, dam, sire, seedKey) {
  const draw = stream(seedKey, 'streak');
  const other = from === 'dam' || from === 'stone-dam' ? sire : from === 'sire' || from === 'stone-sire' ? dam : (draw() < 0.5 ? dam : sire);
  if (draw() >= tune('endurance.inherit.STREAK_CHANCE')) return null;
  return other.core === core ? null : other.core;
}

/** The quirks: the dam's then the sire's, each at QUIRK_PASS (QUIRK_PASS_BOTH when both carry it), Soured never; the
 *  cap and the opposites hold in draw order. @param {Parent} dam @param {Parent} sire */
export function inheritQuirks(dam, sire, seedKey) {
  const draw = stream(seedKey, 'quirks');
  const d = dam.quirks ?? [], s = sire.quirks ?? [];
  const seen = new Set();
  let out = /** @type {string[]} */ ([]);
  for (const q of [...d, ...s]) {
    if (seen.has(q) || q === 'soured') continue;
    seen.add(q);
    const p = d.includes(q) && s.includes(q) ? tune('endurance.inherit.QUIRK_PASS_BOTH') : tune('endurance.inherit.QUIRK_PASS');
    if (draw() < p) out = addQuirk(out, q);
  }
  return out;
}

/** The fifth slot: the first of the parents' skills (dam's first, the Amble is the gait gene's) to pass at SKILL_PASS. @param {Parent} dam @param {Parent} sire */
export function inheritSkill(dam, sire, seedKey) {
  const draw = stream(seedKey, 'skill');
  const seen = new Set();
  for (const k of [...(dam.skills ?? []), ...(sire.skills ?? [])]) {
    if (seen.has(k) || k === 'Amble') continue;
    seen.add(k);
    if (draw() < tune('endurance.inherit.SKILL_PASS')) return k;
  }
  return null;
}

/** Life's shaping: handled daily as a foal for FOAL_HANDLED_DAYS steps toward Willing; left wild as a yearling for YEARLING_WILD_DAYS steps toward Nervous. @param {{ foalHandledDays?: number, yearlingWildDays?: number }} life */
export function shapedCore(core, life = {}) {
  let c = core;
  if ((life.foalHandledDays ?? 0) >= tune('endurance.inherit.FOAL_HANDLED_DAYS')) c = stepToward(c, 'willing');
  if ((life.yearlingWildDays ?? 0) >= tune('endurance.inherit.YEARLING_WILD_DAYS')) c = stepToward(c, 'nervous');
  return c;
}

/** The foal's temperament, whole. @param {Parent} dam @param {Parent} sire */
export function foalTemperament(dam, sire, seedKey) {
  const { core, from } = inheritCore(dam, sire, seedKey);
  return { core, from, streak: inheritStreak(core, from, dam, sire, seedKey), quirks: inheritQuirks(dam, sire, seedKey), inheritedSkill: inheritSkill(dam, sire, seedKey) };
}
