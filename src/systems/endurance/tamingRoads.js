// @ts-check
// ER-4 (design "Other roads"): the gentle way - daily feeding and handling in a pen over 5-7 days, slower, safe, one
// step toward Willing; bronc-busting - straight to the first ride, fast, injurious, a permanent Soured quirk half the
// time; rebonding - a sold or stolen horse accepts a new rider after two weeks of handling, except a Crazy, which
// never gives a second rider the full horse. The fear is never met on these roads, so the Bond cap stays at 3 until a
// join-up's fear phase solves it (joinUp.js fearFix).
import { tune } from './wildTunables.js';
import { stream } from './seedStream.js';
import { stepToward } from './inheritance.js';
import { addQuirk } from './quirks.js';
import { buckIntensity } from './joinUp.js';

const clampTrust = (v) => Math.min(tune('endurance.joinup.TRUST_MAX'), Math.max(0, v));

/** Day `day` of the gentle way: Trust up GENTLE_TRUST_PER_DAY; done once GENTLE_DAYS_MIN are in and Trust is at TRUST_WIN, or at GENTLE_DAYS_MAX regardless; the core steps toward Willing at the end. */
export function gentleDay(core, day, trustBefore = 0) {
  const d = Math.max(0, Math.floor(day));
  const trust = clampTrust(trustBefore + tune('endurance.tame.GENTLE_TRUST_PER_DAY'));
  const done = (d >= tune('endurance.tame.GENTLE_DAYS_MIN') && trust >= tune('endurance.joinup.TRUST_WIN')) || d >= tune('endurance.tame.GENTLE_DAYS_MAX');
  return { trust, done, core: done ? stepToward(core, 'willing') : core, bond: done ? tune('endurance.joinup.GREEN_BOND') : 0, bondCap: tune('endurance.joinup.FEAR_IGNORED_BOND_CAP') };
}

/** The whole gentle way from day 1: how many days it took and what came out. */
export function gentleWay(core) {
  let trust = 0;
  for (let day = 1; day <= tune('endurance.tame.GENTLE_DAYS_MAX'); day++) {
    const r = gentleDay(core, day, trust);
    trust = r.trust;
    if (r.done) return { ...r, days: day };
  }
  return { trust, done: true, core: stepToward(core, 'willing'), bond: tune('endurance.joinup.GREEN_BOND'), bondCap: tune('endurance.joinup.FEAR_IGNORED_BOND_CAP'), days: tune('endurance.tame.GENTLE_DAYS_MAX') };
}

/**
 * Bronc-busting: the first ride with no Trust at BRONC_BUCK_MULT; a fall past FALL_AT injures the rider
 * FALL_INJURY_DAYS x BRONC_INJURY_MULT; the horse is Soured BRONC_SOURED of the time whether it threw you or not.
 * @param {{ core?: string|null, streak?: string|null, quirks?: readonly string[], horsemanship?: number, seedKey: string }} r
 */
export function broncBusting(r) {
  const buck = buckIntensity({ core: r.core, streak: r.streak, horsemanship: r.horsemanship, trust: 0, mult: tune('endurance.tame.BRONC_BUCK_MULT') });
  const fell = buck > tune('endurance.joinup.FALL_AT');
  const soured = stream(r.seedKey, 'bronc')() < tune('endurance.tame.BRONC_SOURED');
  const quirks = soured ? addQuirk([...(r.quirks ?? [])], 'soured') : [...(r.quirks ?? [])];
  return { buck, fell, riderInjuryDays: fell ? tune('endurance.joinup.FALL_INJURY_DAYS') * tune('endurance.tame.BRONC_INJURY_MULT') : 0, soured, quirks, greenBroke: !fell, bond: fell ? 0 : tune('endurance.joinup.GREEN_BOND'), bondCap: tune('endurance.joinup.FEAR_IGNORED_BOND_CAP') };
}

/** Rebonding a horse to a new rider: accepted after REBOND_DAYS of handling (Trust REBOND_TRUST_PER_DAY a day); a Crazy gives the second rider CRAZY_SECOND_RIDER of the horse, never all of it. */
export function rebonding(core, days) {
  const d = Math.max(0, Math.floor(days));
  const accepted = d >= tune('endurance.tame.REBOND_DAYS');
  const trust = clampTrust(d * tune('endurance.tame.REBOND_TRUST_PER_DAY'));
  return { accepted, trust, share: core === 'crazy' ? tune('endurance.tame.CRAZY_SECOND_RIDER') : 1, bond: accepted ? tune('endurance.joinup.GREEN_BOND') : 0 };
}
