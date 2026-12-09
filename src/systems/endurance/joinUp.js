// @ts-check
// ER-4 (design "The taming mini-game: join-up"): four phases over one Trust gauge. Pressure and release - drive the
// horse away, release on the signal (the beat is the temperament's: Willing early and often, Stubborn rarely, Crazy
// signals then explodes). Approach and touch - a slow meter stopped the instant an ear flicks back. The hidden fear -
// Horse Sense surfaces the clue, the fix is a choice; solved it lifts the Bond cap to 5, ignored it caps Bond at 3
// for life. The first ride - the buck from Crazy and Nervous, damped by Horsemanship and the Trust earned; a fall
// injures the rider and keeps a third less Trust. Pure: every step answers a new state, every draw is seeded.
import { tune } from './wildTunables.js';
import { stream } from './seedStream.js';
import { CORES } from './temperament.js';
import { FEARS } from './wildHerds.js';
import { legendTamed } from './legendaryWild.js';

export const PHASES = Object.freeze(['pressure', 'approach', 'fear', 'ride', 'done']);
/** What Horse Sense says of each fear, and the fix that answers it (data). */
export const FEAR_CLUES = Object.freeze({ shadow: 'it flinches when the light shifts', cloth: 'it eyes your cloak', water: 'it balks at the wet ground', dogs: 'its ears pin at a bark', 'left-side': 'it swings away when you come up on the near side' });
export const FEAR_FIXES = Object.freeze({ shadow: 'face-sun', cloth: 'drop-cloak', water: 'dry-ground', dogs: 'tie-dogs', 'left-side': 'approach-right' });
export const FIXES = Object.freeze(FEARS.map((f) => FEAR_FIXES[f]));

const clampTrust = (v) => Math.min(tune('endurance.joinup.TRUST_MAX'), Math.max(0, v));
const coreKey = (c) => (CORES.includes(c ?? '') ? c : 'steady');

/** A fresh session over a wild horse (rollWildHorse's record or a legend's). @param {{ core?: string|null, streak?: string|null, fear?: string, legendary?: boolean }} h */
export function newJoinUp(h) {
  return Object.freeze({
    core: coreKey(h.core), streak: CORES.includes(h.streak ?? '') ? h.streak : null, fear: FEARS.includes(h.fear ?? '') ? h.fear : FEARS[0], legendary: !!h.legendary,
    phase: 'pressure', trust: 0, signals: 0, exploded: 0, steps: 0, meter: 0, flicked: false, waitS: 0,
    fearSolved: false, fearSkipped: false, bondCap: null, sessions: 0, falls: 0, riderInjuryDays: 0, bond: 0,
  });
}

/** The seconds to the n-th signal: the core's beat with a seeded wobble of SIGNAL_JITTER. */
export function signalAt(core, n, seedKey) {
  const d = stream(seedKey, 'signal', String(n))();
  return tune(`endurance.joinup.SIGNAL_S.${coreKey(core)}`) * (1 + tune('endurance.joinup.SIGNAL_JITTER') * (d * 2 - 1));
}

/** The rider released `offsetS` after the signal (negative: before it): early and late lose Trust, inside the window gains it; a Crazy may then explode. */
export function pressureRelease(s, offsetS, seedKey) {
  if (s.phase !== 'pressure') return { state: s, event: 'wrong-phase' };
  let trust = s.trust, event, exploded = s.exploded;
  if (offsetS < 0) { trust -= tune('endurance.joinup.TRUST_EARLY'); event = 'early'; } else if (offsetS > tune('endurance.joinup.RELEASE_WINDOW_S')) { trust -= tune('endurance.joinup.TRUST_LATE'); event = 'late'; } else {
    trust += tune('endurance.joinup.TRUST_ON_RELEASE'); event = 'release';
    if (s.core === 'crazy' && stream(seedKey, 'explode', String(s.signals))() < tune('endurance.joinup.CRAZY_EXPLODE_CHANCE')) { trust -= tune('endurance.joinup.EXPLODE_TRUST'); event = 'explode'; exploded++; }
  }
  trust = clampTrust(trust);
  const phase = trust >= tune('endurance.joinup.TRUST_WIN') ? 'approach' : 'pressure';
  return { state: Object.freeze({ ...s, trust, signals: s.signals + 1, exploded, phase }), event };
}

/** One second of the approach: advance (the meter up APPROACH_STEP; through a flicked ear it costs Trust and ground) or wait (a flicked horse softens after EAR_WAIT_S). The shoulder at 100 ends the phase. */
export function approachStep(s, advance, seedKey) {
  if (s.phase !== 'approach') return { state: s, event: 'wrong-phase' };
  const step = tune('endurance.joinup.APPROACH_STEP');
  let { trust, meter, flicked, waitS } = s;
  let event;
  if (flicked) {
    if (advance) { trust = clampTrust(trust - tune('endurance.joinup.EAR_MISS_TRUST')); meter = Math.max(0, meter - step); waitS = 0; event = 'pushed-through'; } else { waitS += 1; if (waitS >= tune('endurance.joinup.EAR_WAIT_S')) { flicked = false; waitS = 0; event = 'softened'; } else event = 'waiting'; }
  } else if (advance) {
    meter = Math.min(100, meter + step); event = 'advanced';
    if (meter < 100 && stream(seedKey, 'flick', String(s.steps))() < tune('endurance.joinup.EAR_FLICK_CHANCE')) { flicked = true; event = 'ear-flick'; }
  } else event = 'idle';
  let phase = s.phase;
  if (meter >= 100) { trust = clampTrust(trust + tune('endurance.joinup.TOUCH_TRUST')); phase = 'fear'; event = 'touched'; }
  return { state: Object.freeze({ ...s, trust, meter, flicked, waitS, steps: s.steps + 1, phase }), event };
}

/** What the rider is shown at the fear: the clue only with Husbandry at HORSE_SENSE_SKILL; the choices always. */
export function fearClues(s, husbandry) {
  const sense = (husbandry ?? 0) >= tune('endurance.joinup.HORSE_SENSE_SKILL');
  return { clue: sense ? FEAR_CLUES[s.fear] : null, choices: [...FIXES, 'skip'] };
}

/** The fix chosen: right solves it (FEAR_TRUST, the cap at FEAR_BOND_CAP), `skip` caps Bond at FEAR_IGNORED_BOND_CAP for life, wrong costs WRONG_FIX_TRUST and the phase stays. */
export function fearFix(s, choice) {
  if (s.phase !== 'fear') return { state: s, event: 'wrong-phase' };
  if (choice === 'skip' || choice == null) return { state: Object.freeze({ ...s, fearSkipped: true, bondCap: tune('endurance.joinup.FEAR_IGNORED_BOND_CAP'), phase: 'ride' }), event: 'skipped' };
  if (choice === FEAR_FIXES[s.fear]) return { state: Object.freeze({ ...s, fearSolved: true, trust: clampTrust(s.trust + tune('endurance.joinup.FEAR_TRUST')), bondCap: tune('endurance.joinup.FEAR_BOND_CAP'), phase: 'ride' }), event: 'solved' };
  return { state: Object.freeze({ ...s, trust: clampTrust(s.trust - tune('endurance.joinup.WRONG_FIX_TRUST')) }), event: 'wrong' };
}

/** The buck: BUCK_BASE plus Crazy's and Nervous's (a streak at BUCK_STREAK_MULT), damped by Horsemanship and Trust. @param {{ core?: string|null, streak?: string|null, horsemanship?: number, trust?: number, mult?: number }} r */
export function buckIntensity(r = {}) {
  const of = (c) => (c === 'crazy' ? tune('endurance.joinup.BUCK_CRAZY') : c === 'nervous' ? tune('endurance.joinup.BUCK_NERVOUS') : 0);
  const raw = tune('endurance.joinup.BUCK_BASE') + of(r.core) + of(r.streak) * tune('endurance.joinup.BUCK_STREAK_MULT');
  const damp = Math.max(0, 1 - Math.min(100, Math.max(0, r.horsemanship ?? 0)) * tune('endurance.joinup.BUCK_PER_HORSEMANSHIP') - Math.max(0, r.trust ?? 0) * tune('endurance.joinup.BUCK_PER_TRUST'));
  return raw * damp * (r.mult ?? 1);
}

/** The first ride: past FALL_AT the rider falls (Trust x FALL_TRUST_KEEP, FALL_INJURY_DAYS) and the phase stays; else the horse is green-broke at GREEN_BOND. */
export function firstRide(s, r = {}) {
  if (s.phase !== 'ride') return { state: s, event: 'wrong-phase', buck: 0 };
  const buck = buckIntensity({ core: s.core, streak: s.streak, horsemanship: r.horsemanship, trust: s.trust });
  if (buck > tune('endurance.joinup.FALL_AT')) return { state: Object.freeze({ ...s, trust: clampTrust(s.trust * tune('endurance.joinup.FALL_TRUST_KEEP')), falls: s.falls + 1, riderInjuryDays: s.riderInjuryDays + tune('endurance.joinup.FALL_INJURY_DAYS') }), event: 'fall', buck };
  return { state: Object.freeze({ ...s, phase: 'done', sessions: s.sessions + 1, bond: tune('endurance.joinup.GREEN_BOND') }), event: 'green-broke', buck };
}

/** A legend wants several sessions: a finished pass that is not yet enough opens the next (Trust and the fear kept). */
export function nextSession(s) {
  return Object.freeze({ ...s, phase: 'pressure', meter: 0, flicked: false, waitS: 0 });
}

/** Done: a normal horse after one pass; a legend after SESSIONS_MIN with its fear solved. */
export const joinUpDone = (s) => s.phase === 'done' && (!s.legendary || legendTamed(s.sessions, s.fearSolved));

/** The pass's length in minutes: SESSION_MIN..MAX by how rarely the core signals. */
export function sessionMinutes(core) {
  const beats = CORES.map((c) => tune(`endurance.joinup.SIGNAL_S.${c}`));
  const lo = Math.min(...beats), hi = Math.max(...beats);
  const share = hi > lo ? (tune(`endurance.joinup.SIGNAL_S.${coreKey(core)}`) - lo) / (hi - lo) : 0;
  return tune('endurance.joinup.SESSION_MIN') + (tune('endurance.joinup.SESSION_MAX') - tune('endurance.joinup.SESSION_MIN')) * share;
}

/** What the tamer takes away: green-broke at Bond 1 as the bonded rider, the cap, the fear's fix (a solved `shadow` fixes Shadow-shy). */
export const joinUpResult = (s) => ({ greenBroke: joinUpDone(s), bond: s.bond, bondCap: s.bondCap ?? tune('endurance.joinup.FEAR_IGNORED_BOND_CAP'), bondedRider: joinUpDone(s), fearSolved: s.fearSolved, shadowFixed: s.fearSolved && s.fear === 'shadow', riderInjuryDays: s.riderInjuryDays });
