// @ts-check
// M2-8: the matcher - a rule's condition against the flat and the place it stands in.
//
// EVERY CONDITION A RULE DECLARES MUST HOLD; a condition it leaves out is not asked. A place the caller cannot
// answer (a context field left undefined) FAILS a rule that asks about it, rather than passing it: a pack that
// says "taverns only" must not paint the whole street because the host forgot to say which building this is.
// Quality and the hour are bands; the hour band wraps, so `[18, 6]` is the night.
import { SEASONS } from '../../systems/gameDate.js';

const inList = (ns, v) => ns == null || (Number.isInteger(v) && ns.includes(v));
const inBand = (b, v) => b == null || (typeof v === 'number' && Number.isFinite(v) && v >= b[0] && v <= b[1]);
/** The hour band, which may wrap past midnight; both ends inclusive of the hour they name, as a clock reads. */
function inHours(b, hour) {
  if (b == null) return true;
  if (typeof hour !== 'number' || !Number.isFinite(hour)) return false;
  const [lo, hi] = b;
  return lo <= hi ? hour >= lo && hour < hi : hour >= lo || hour < hi;
}

/** Whether one rule holds for `flat` in `ctx`. */
export function ruleMatches(rule, flat, ctx = {}) {
  if (rule.flat[0] !== flat?.archive || rule.flat[1] !== flat?.record) return false;
  const w = rule.when;
  return inList(w.regions, ctx.region) && inList(w.climates, ctx.climate)
    && inList(w.buildings, ctx.building) && inList(w.factions, ctx.faction)
    && inList(w.seasons, ctx.season) && inList(w.weather, ctx.weather)
    && inBand(w.quality, ctx.quality) && inHours(w.hours, ctx.hour);
}

/**
 * FIRST MATCH WINS over the rules as given. The registry hands them newest pack first (registry.js says why), so
 * the last pack a player switched on is the one that paints.
 * @returns {object|null} the rule, or null when none holds
 */
export function firstFlatRule(rules, flat, ctx = {}) {
  for (const rule of rules) if (ruleMatches(rule, flat, ctx)) return rule;
  return null;
}

/** The seasons by name, for a rule file that would rather read than count (the extractors write the numbers). */
export const SEASON_NAMES = Object.freeze({ fall: SEASONS.Fall, spring: SEASONS.Spring, summer: SEASONS.Summer, winter: SEASONS.Winter });
