// @ts-check
// ER-1 (design "Quirks"): up to three per horse, from the parents or picked up in life; opposites never coexist. Every
// quirk is a number somewhere in the ride, the yard or the feed bill, and Soured is the one the rider earns.
import { tune } from './husbandryTunables.js';

export const QUIRKS = Object.freeze(['drinks-anywhere', 'picky-drinker', 'sure-footed', 'clumsy', 'cold-backed', 'hot-start', 'night-eyes', 'night-shy', 'shadow-shy', 'herd-bound', 'loner', 'easy-keeper', 'hard-keeper', 'mouthy', 'kicker', 'biter', 'soured']);
export const OPPOSITES = Object.freeze([['drinks-anywhere', 'picky-drinker'], ['sure-footed', 'clumsy'], ['cold-backed', 'hot-start'], ['night-eyes', 'night-shy'], ['herd-bound', 'loner'], ['easy-keeper', 'hard-keeper']]);
/** What the stable yard's desensitising removes (design: "Shadow-shy and similar quirks"). */
export const DESENSITISE_REMOVES = Object.freeze(['shadow-shy', 'night-shy']);
const NUISANCES = Object.freeze(['mouthy', 'kicker', 'biter']);

/** The quirk's opposite, if it has one. */
export function oppositeOf(q) {
  for (const [a, b] of OPPOSITES) { if (q === a) return b; if (q === b) return a; }
  return null;
}

/** Add a quirk: refused (the list unchanged) when unknown, already held, its opposite is held, or the horse carries MAX. @param {readonly string[]} quirks */
export function addQuirk(quirks, q) {
  if (!QUIRKS.includes(q) || quirks.includes(q)) return [...quirks];
  const opp = oppositeOf(q);
  if (opp && quirks.includes(opp)) return [...quirks];
  if (quirks.length >= tune('endurance.quirk.MAX')) return [...quirks];
  return [...quirks, q];
}
/** @param {readonly string[]} quirks */
export const removeQuirk = (quirks, q) => quirks.filter((x) => x !== q);

/** How willing the horse is to drink (0..1) at its own water or a stranger's. @param {readonly string[]} quirks @param {{ strangerWater?: boolean, refusesStrangerWater?: boolean }} r */
export function drinkWillingness(quirks, r = {}) {
  if (quirks.includes('drinks-anywhere')) return 1;
  if (r.strangerWater && r.refusesStrangerWater) return 0;
  if (quirks.includes('picky-drinker')) return tune('endurance.quirk.PICKY_DRINK');
  return r.strangerWater ? tune('endurance.quirk.DRINK_STRANGE_WATER') : 1;
}

/** Handling points on technical ground. @param {readonly string[]} quirks */
export function handlingMod(quirks, technical) {
  if (!technical) return 0;
  if (quirks.includes('sure-footed')) return tune('endurance.quirk.SURE_FOOTED_HANDLING');
  if (quirks.includes('clumsy')) return tune('endurance.quirk.CLUMSY_HANDLING');
  return 0;
}

/** The first mile: Cold-backed is slow through it, Hot start burns through it unless held. @param {readonly string[]} quirks @param {{ kmSinceStart: number, held?: boolean }} r */
export function firstMile(quirks, r) {
  const inFirst = r.kmSinceStart < tune('endurance.quirk.FIRST_MILE_KM');
  return {
    speedMult: inFirst && quirks.includes('cold-backed') ? tune('endurance.quirk.COLD_BACKED_SPEED') : 1,
    extraCostPerKm: inFirst && quirks.includes('hot-start') && !r.held ? tune('endurance.quirk.HOT_START_COST') : 0,
  };
}

/** The dark: everyone slows to NIGHT_SPEED but Night eyes; Night-shy spooks. @param {readonly string[]} quirks */
export function nightEffects(quirks, night) {
  if (!night) return { speedMult: 1, spookPerKm: 0 };
  return { speedMult: quirks.includes('night-eyes') ? 1 : tune('endurance.quirk.NIGHT_SPEED'), spookPerKm: quirks.includes('night-shy') ? tune('endurance.quirk.NIGHT_SHY_SPOOK_PER_KM') : 0 };
}

/** Shadow-shy spooks until the rider finds the fix (ER-4's join-up). @param {readonly string[]} quirks */
export const shadowSpookPerKm = (quirks, fixed) => (quirks.includes('shadow-shy') && !fixed ? tune('endurance.quirk.SHADOW_SHY_SPOOK_PER_KM') : 0);

/** Company: Herd-bound is calmer and faster in a pack and miserable alone; Loner the reverse. @param {readonly string[]} quirks @param {{ inPack?: boolean, alone?: boolean }} r */
export function companyEffects(quirks, r = {}) {
  const herd = quirks.includes('herd-bound'), loner = quirks.includes('loner');
  const likesPack = herd ? r.inPack : loner ? r.alone : false;
  const hatesIt = herd ? r.alone : loner ? r.inPack : false;
  return { moralePerH: likesPack ? tune('endurance.quirk.HERD_PACK_MORALE_PER_H') : hatesIt ? tune('endurance.quirk.HERD_ALONE_MORALE_PER_H') : 0, costBoon: likesPack ? tune('endurance.quirk.HERD_PACK_BOON') : 0 };
}

/** The keeper's feed bill and how it holds condition when idle. @param {readonly string[]} quirks */
export function keeper(quirks) {
  if (quirks.includes('easy-keeper')) return { feedMult: tune('endurance.quirk.EASY_KEEPER_FEED'), retentionMult: tune('endurance.quirk.EASY_KEEPER_RETENTION') };
  if (quirks.includes('hard-keeper')) return { feedMult: tune('endurance.quirk.HARD_KEEPER_FEED'), retentionMult: tune('endurance.quirk.HARD_KEEPER_RETENTION') };
  return { feedMult: 1, retentionMult: 1 };
}

/** Mouthy, Kicker and Biter slow the crew; a Kicker's hind kick is worth more in war. @param {readonly string[]} quirks */
export function nuisance(quirks) {
  return { refillMult: quirks.some((q) => NUISANCES.includes(q)) ? tune('endurance.quirk.CREW_NUISANCE_REFILL') : 1, kickMult: quirks.includes('kicker') ? tune('endurance.quirk.KICKER_WAR') : 1 };
}

/** Soured: refuses Push, hates gates, costs more (ER-0's boon.SOURED_COST). @param {readonly string[]} quirks */
export const souredEffects = (quirks) => (quirks.includes('soured') ? { refusesPush: true, gateMult: tune('endurance.quirk.SOURED_GATE_MULT') } : { refusesPush: false, gateMult: 1 });

/** The chance this week sours the horse: the load over its threshold and abuse (whips past SOURED_ABUSE_WHIPS), both over the temperament's resistance. @param {{ loadOver?: number, whips?: number, sourResist?: number }} r */
export function souredChance(r = {}) {
  const abuse = (r.whips ?? 0) >= tune('endurance.quirk.SOURED_ABUSE_WHIPS') ? tune('endurance.quirk.SOURED_ABUSE_CHANCE') : 0;
  const over = Math.max(0, r.loadOver ?? 0) * tune('endurance.load.SOUR_PER_OVER');
  return Math.min(1, (over + abuse) / Math.max(1e-9, r.sourResist ?? 1));
}

/** A week of light work with a bond counts toward removing Soured; a hard week or a cold rider resets the count. Answers the new count and whether the quirk lifts. @param {{ weekLoad: number, bond: number }} r */
export function souredRemoval(progress, r) {
  const light = r.weekLoad <= tune('endurance.quirk.SOURED_LIGHT_LOAD') && r.bond >= tune('endurance.quirk.SOURED_REMOVE_BOND');
  const next = light ? progress + 1 : 0;
  return { progress: next, removed: next >= tune('endurance.quirk.SOURED_REMOVE_WEEKS') };
}

/** Desensitising a quirk the yard can remove: one session a day counts; at DESENSITISE_SESSIONS the quirk lifts; a session after one already today is rushed. @param {readonly string[]} quirks */
export function desensitise(quirks, q, sessions, sessionsToday) {
  if (!DESENSITISE_REMOVES.includes(q) || !quirks.includes(q)) return { quirks: [...quirks], sessions, removed: false, moraleCost: 0 };
  const rushed = sessionsToday >= 1;
  const next = rushed ? sessions : sessions + 1;
  const removed = next >= tune('endurance.quirk.DESENSITISE_SESSIONS');
  return { quirks: removed ? removeQuirk(quirks, q) : [...quirks], sessions: removed ? 0 : next, removed, moraleCost: rushed ? tune('endurance.activity.DESENS.RUSHED_MORALE') : 0 };
}
