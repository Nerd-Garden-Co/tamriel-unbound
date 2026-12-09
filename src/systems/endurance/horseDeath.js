// @ts-check
// ER-6 (design "Death, injury and welfare"; ENDURANCE-PLAN default 2): a horse never dies without warning and never from
// one input - every path runs through a state the rider can see and leave. The Exhausted state lives if treated inside
// TREAT_WINDOW_MIN. Permadeath is per event: sanctioned rides under ride-vet cover pull the horse, grand races, the
// Great Race and war games are permanent, the open sandbox keeps its own rule. Grade-3 lameness waits for a Vet; a
// retired horse breeds, teaches or stands in a pasture.
import { tune } from './riderTunables.js';
import { tune as tune0 } from './enduranceTunables.js';
import { metabolic, lamenessGrade } from './gauges.js';
import { restAfterRaceDays, healDamage, permanentFloor } from './conditioning.js';

export const DEATH_PATHS = Object.freeze(['metabolic', 'breakdown', 'fall', 'drowning', 'predators', 'old-age', 'neglect']);
export const WARNING = Object.freeze({
  metabolic: 'lathered sweat, head low, staggering, refuses water, breathing that does not settle',
  breakdown: 'shortened stride, head-bobbing lameness, stumbles',
  fall: 'the horse refuses first',
  drowning: 'the horse refuses first',
  predators: 'spooks, ears, a Brave horse standing its ground',
  'old-age': 'stats decline on the age curve',
  neglect: 'body condition falls, coat dulls',
});
export const EXIT = Object.freeze({
  metabolic: 'stop, cool, water; a vet or crew within 10 minutes',
  breakdown: 'dismount and lead; the horse survives lame',
  fall: 'turn back',
  drowning: 'turn back',
  predators: 'ride away',
  'old-age': 'retire to breeding or pasture',
  neglect: 'feed, treat, rest',
});
export const FORMATS = Object.freeze(['endurance-ride', 'staged', 'grand', 'ride-and-sail', 'derby-relay', 'ride-and-tie', 'match-race', 'war-games', 'great-race', 'courier']);
export const TREATERS = Object.freeze(['vet', 'crew', 'ride-vet']);

const num = (v, d = 0) => (Number.isFinite(v) ? /** @type {number} */ (v) : d);

/**
 * @typedef {object} DeathContext
 * @property {string} [gait]
 * @property {boolean} [pushing]
 * @property {number} [shortcutFailedTier]
 * @property {number} [descentDeg]
 * @property {number} [courage]
 * @property {boolean} [descentSkill]      a seat technique or a led descent
 * @property {boolean} [swimming]
 * @property {number} [hardiness]
 * @property {boolean} [stormAtSea]
 * @property {boolean} [night]
 * @property {boolean} [alone]
 * @property {number} [ageYears]
 * @property {number} [lifespan]
 * @property {number} [bcs]
 * @property {number} [untreatedDays]
 */

/** Every path the horse stands on now: `imminent` when the next step kills, `refuses` when the horse will not go, `risk` a chance an hour. @param {{ energy: number, hr: number, hydration: number, damage: number, dryHotMin?: number }} g @param {DeathContext} c */
export function deathPaths(g, c = {}) {
  const out = [];
  const row = (path, imminent, extra = {}) => out.push({ path, imminent, warning: WARNING[path], exit: EXIT[path], refuses: false, risk: 0, ...extra });
  const gg = { ...g, dryHotMin: num(g.dryHotMin) };
  if (metabolic(gg, !!c.pushing)) row('metabolic', true);
  else if (g.hydration < tune0('endurance.gauge.METABOLIC_HYDRATION') || g.energy <= 0) row('metabolic', false);
  const broken = g.damage > tune('endurance.welfare.BREAKDOWN_DAMAGE');
  if ((broken && c.gait === 'gallop') || num(c.shortcutFailedTier) >= 3) row('breakdown', true);
  else if (broken) row('breakdown', false);
  if (num(c.descentDeg) >= tune('endurance.welfare.DESCENT_DEG') && num(c.courage, 50) < tune('endurance.welfare.DESCENT_COURAGE') && !c.descentSkill) row('fall', true, { refuses: true });
  if ((c.swimming && num(c.hardiness, 50) < tune('endurance.welfare.SWIM_HARDINESS')) || c.stormAtSea) row('drowning', true, { refuses: true });
  if (c.night && c.alone) row('predators', false, { risk: tune('endurance.welfare.NIGHT_ALONE_RISK') });
  if (Number.isFinite(c.lifespan) && num(c.ageYears) >= num(c.lifespan)) row('old-age', false);
  if ((Number.isFinite(c.bcs) && num(c.bcs) <= tune('endurance.welfare.NEGLECT_BCS')) || num(c.untreatedDays) >= tune('endurance.welfare.NEGLECT_DAYS')) row('neglect', false);
  return out;
}

/** The Exhausted state opens at the collapse's minute. */
export const collapse = (atMin) => ({ collapsedAt: num(atMin), treatedAt: null });

/** Who may treat: a player Vet at TREATER_VET_SKILL, a crew member with Field Care, the ride vet at a gate. @param {{ by?: string, vetLevel?: number, fieldCare?: boolean }} t */
export function mayTreat(t) {
  if (t.by === 'ride-vet') return true;
  if (t.by === 'vet') return num(t.vetLevel) >= tune('endurance.welfare.TREATER_VET_SKILL');
  if (t.by === 'crew') return !!t.fieldCare;
  return false;
}

/**
 * Treatment inside the window: the horse lives, PERMANENT_LOSS_CHANCE of the time with a permanent Hardiness loss and
 * the Soured quirk (the draw the caller's); past the window it dies untreated; an unqualified treater changes nothing.
 * @param {{ collapsedAt: number, treatedAt: number|null }} s @param {{ atMin: number, by?: string, vetLevel?: number, fieldCare?: boolean, km?: number }} t @param {() => number} draw
 */
export function treatCollapse(s, t, draw) {
  const late = num(t.atMin) - s.collapsedAt > tune('endurance.welfare.TREAT_WINDOW_MIN');
  if (late) return { treated: false, survives: false, reason: 'too-late', hardinessLoss: 0, soured: false, restDays: 0 };
  if (!mayTreat(t)) return { treated: false, survives: true, reason: 'not-qualified', hardinessLoss: 0, soured: false, restDays: 0 };
  const scarred = draw() < tune('endurance.welfare.PERMANENT_LOSS_CHANCE');
  return { treated: true, survives: true, reason: null, hardinessLoss: scarred ? tune('endurance.welfare.PERMANENT_HARDINESS_LOSS') : 0, soured: scarred, restDays: restAfterRaceDays(num(t.km), { collapsed: true }) };
}

/** Untreated: alive inside the window, dead past it. @param {{ collapsedAt: number, treatedAt: number|null }} s */
export const untreatedOutcome = (s, nowMin) => (num(nowMin) - s.collapsedAt > tune('endurance.welfare.TREAT_WINDOW_MIN') ? 'dies' : 'collapsed');

/** The event's death rule, shown on the entry card. @param {{ sandboxAllowsLoss?: boolean }} o */
export function eventDeathRule(format, o = {}) {
  const f = FORMATS.includes(format) ? format : 'endurance-ride';
  const covered = f === 'endurance-ride' || f === 'derby-relay' || f === 'ride-and-tie' || f === 'ride-and-sail';
  const permanent = f === 'staged' || f === 'grand' || f === 'great-race' || f === 'war-games';
  const sandbox = f === 'match-race' || f === 'courier';
  return {
    format: f,
    permadeath: permanent || (sandbox && !!o.sandboxAllowsLoss),
    cover: covered ? 'ride-vet' : 'none',
    onCollapse: covered ? 'pull' : 'exhausted',
    seaLegs: f === 'ride-and-sail' ? (o.sandboxAllowsLoss ? 'permadeath' : 'pull') : null,
    onEntryCard: true,
  };
}

/** A collapse under the event's rule: pulled under cover unless the rider rode on past the pull; else the Exhausted state's own outcome. @param {{ onCollapse: string, permadeath: boolean }} rule @param {{ rodeOnAfterPull?: boolean, treated?: boolean, km?: number }} c */
export function collapseOutcome(rule, c = {}) {
  if (rule.onCollapse === 'pull' && !c.rodeOnAfterPull) return { outcome: 'pulled', dies: false, restDays: restAfterRaceDays(num(c.km), { collapsed: true }) };
  if (c.treated) return { outcome: 'treated', dies: false, restDays: restAfterRaceDays(num(c.km), { collapsed: true }) };
  return { outcome: rule.permadeath ? 'dies' : 'pulled', dies: !!rule.permadeath, restDays: rule.permadeath ? 0 : restAfterRaceDays(num(c.km), { collapsed: true }) };
}

/** Lameness: grades under VET_NEEDED_GRADE heal with rest (ER-1); from it a Vet at VET_TREAT_SKILL heals VET_HEAL_PER_DAY a day, never under the permanent floor. @param {{ vetLevel?: number, days?: number, peakDamage?: number }} t */
export function vetTreat(damage, t = {}) {
  const d = Math.max(0, num(damage)), peak = Math.max(d, num(t.peakDamage, d)), days = Math.max(0, num(t.days));
  const grade = lamenessGrade(d);
  if (grade < tune('endurance.welfare.VET_NEEDED_GRADE')) return { ok: true, reason: null, grade, damage: healDamage(d, days, peak), byVet: false };
  if (num(t.vetLevel) < tune('endurance.welfare.VET_TREAT_SKILL')) return { ok: false, reason: 'needs-vet', grade, damage: d, byVet: false };
  return { ok: true, reason: null, grade, damage: Math.max(permanentFloor(peak), d - days * tune('endurance.welfare.VET_HEAL_PER_DAY')), byVet: true };
}

export const RETIREMENTS = Object.freeze(['breeding', 'schoolmaster', 'pasture']);

/** Where a retired horse goes: a gelding never to breeding, a schoolmaster from SCHOOLMASTER_AGE. @param {{ sex?: string, ageYears?: number }} h */
export function retire(h, kind) {
  if (!RETIREMENTS.includes(kind)) return { ok: false, reason: 'unknown-retirement' };
  if (kind === 'breeding' && h.sex === 'gelding') return { ok: false, reason: 'gelding' };
  if (kind === 'schoolmaster' && num(h.ageYears) < tune('endurance.retire.SCHOOLMASTER_AGE')) return { ok: false, reason: 'too-young' };
  return { ok: true, reason: null };
}

/** An old schoolmaster stabled with a young horse raises its Wit SCHOOLMASTER_WIT_PER_WEEK a week toward SCHOOLMASTER_SHARE of its own. */
export function schoolmasterWit(oldWit, youngWit, weeks) {
  const cap = Math.max(num(youngWit), num(oldWit) * tune('endurance.retire.SCHOOLMASTER_SHARE'));
  return Math.min(cap, num(youngWit) + Math.max(0, num(weeks)) * tune('endurance.retire.SCHOOLMASTER_WIT_PER_WEEK'));
}
