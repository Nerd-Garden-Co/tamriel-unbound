// @ts-check
// ER-1 (design "Weekly load"): the sum of effort over seven days against a threshold set by Hardiness and base; every
// unit over it risks tying-up, a Soured quirk or an injury. The sweet spot copies real programmes: three slow days, two
// hard days, two of turnout. The layoff and the hold carry their own tying-up rolls.
import { tune } from './husbandryTunables.js';

/** The week's threshold. */
export const loadThreshold = (hardiness, base) => tune('endurance.load.THRESHOLD_BASE') + Math.max(0, hardiness ?? 0) * tune('endurance.load.THRESHOLD_PER_HARDINESS') + (base ? tune('endurance.load.THRESHOLD_BASE_DONE') : 0);

/** The load in force: every session inside the week's window. @param {readonly { dayAgo: number, effort: number }[]} sessions */
export const weekLoad = (sessions) => sessions.filter((s) => s.dayAgo >= 0 && s.dayAgo < tune('endurance.load.WEEK_DAYS')).reduce((a, s) => a + Math.max(0, s.effort), 0);

export const overload = (load, threshold) => Math.max(0, load - threshold);

/** The three risks a week over its threshold runs, each a probability. @param {{ sourResist?: number, tieUpMult?: number }} r */
export function overloadRisks(over, r = {}) {
  const o = Math.max(0, over);
  return {
    tieUp: Math.min(1, o * tune('endurance.load.TIE_UP_PER_OVER') * (r.tieUpMult ?? 1)),
    soured: Math.min(1, o * tune('endurance.load.SOUR_PER_OVER') / Math.max(1e-9, r.sourResist ?? 1)),
    injury: Math.min(1, o * tune('endurance.load.INJURY_PER_OVER')),
  };
}

/** A week's days as slow / hard / rest counts. @param {readonly string[]} days */
export function weekShape(days) {
  const s = { slow: 0, hard: 0, rest: 0 };
  for (const d of days) { if (d === 'slow') s.slow++; else if (d === 'hard') s.hard++; else if (d === 'rest') s.rest++; }
  return s;
}
/** @param {{ slow: number, hard: number, rest: number }} s */
export const isSweetSpot = (s) => s.slow === tune('endurance.load.SWEET_SLOW') && s.hard === tune('endurance.load.SWEET_HARD') && s.rest === tune('endurance.load.SWEET_REST');

/** Rested LAYOFF_DAYS or more then worked hard inside the first LAYOFF_HARD_KM: the tying-up roll, doubled on grain. @param {{ restedDays: number, kmSinceStart: number, hard: boolean, tieUpMult?: number }} r */
export function layoffTieUp(r) {
  if (!(r.restedDays >= tune('endurance.load.LAYOFF_DAYS')) || !r.hard || !(r.kmSinceStart < tune('endurance.load.LAYOFF_HARD_KM'))) return 0;
  return Math.min(1, tune('endurance.load.TIE_UP_LAYOFF') * (r.tieUpMult ?? 1));
}

/** The first AFTER_HOLD_KM after a hold at walk and trot, or roll. @param {{ kmSinceHold: number, gait: string }} r */
export const afterHoldTieUp = (r) => (r.kmSinceHold < tune('endurance.load.AFTER_HOLD_KM') && (r.gait === 'canter' || r.gait === 'gallop') ? tune('endurance.load.TIE_UP_AFTER_HOLD') : 0);

/** Turnout recovers the load RECOVER_PER_DAY a day. */
export const turnoutRecovery = (load, days) => Math.max(0, load - Math.max(0, days) * tune('endurance.load.RECOVER_PER_DAY'));
