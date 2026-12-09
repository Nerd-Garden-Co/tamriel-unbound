// @ts-check
// ER-1 (design "Feeding"): forage is the baseline; grain adds Energy and Acceleration and pushes the temperament toward
// Nervous and the tying-up roll up; salt keeps water in; body condition 1-9 with racing weight at 4-5, thinner no reserve
// for the last 30 km, fatter overheating and loading the legs; easy and hard keepers move the bill.
import { tune } from './husbandryTunables.js';
import { keeper } from './quirks.js';

export const FEEDS = Object.freeze(['forage', 'grain', 'oats']);

/** What the feed plan does to the day. @param {{ feed?: string, salt?: boolean, weeksOnGrain?: number }} plan */
export function feedEffects(plan = {}) {
  const grain = plan.feed === 'grain' || plan.feed === 'oats';
  return {
    startEnergy: grain ? tune('endurance.feed.GRAIN_ENERGY') : 0,
    accelMod: grain ? tune('endurance.feed.GRAIN_ACCEL') : 0,
    tieUpMult: grain ? tune('endurance.feed.GRAIN_TIE_UP_MULT') : 1,
    sweatMult: plan.salt ? tune('endurance.feed.SALT_SWEAT') : 1,
    nervousStep: grain && (plan.weeksOnGrain ?? 0) >= tune('endurance.feed.GRAIN_NERVOUS_WEEKS'),
  };
}

const clampBcs = (b) => Math.min(tune('endurance.feed.BCS_MAX'), Math.max(tune('endurance.feed.BCS_MIN'), Number.isFinite(b) ? b : tune('endurance.feed.BCS_RACE_LOW')));

/** What a body condition score does on the day. */
export function bcsEffects(bcs) {
  const b = clampBcs(bcs), lo = tune('endurance.feed.BCS_RACE_LOW'), hi = tune('endurance.feed.BCS_RACE_HIGH');
  const thin = Math.max(0, lo - b), fat = Math.max(0, b - hi);
  return {
    racing: thin === 0 && fat === 0,
    reserveMult: thin > 0 ? tune('endurance.feed.BCS_THIN_RESERVE') : 1,
    lastKm: tune('endurance.feed.BCS_THIN_LAST_KM'),
    lastKmBane: thin * tune('endurance.feed.BCS_THIN_COST_PER_PT'),
    heatBane: fat * tune('endurance.feed.BCS_FAT_HEAT_PER_PT'),
    soundMult: 1 + fat * tune('endurance.feed.BCS_FAT_SOUND_PER_PT'),
  };
}

/** A week moves the score by the feed over maintenance and work, the keeper's feed worth more or less. @param {{ feedUnits: number, weekEffort: number, quirks?: readonly string[] }} w */
export function bcsWeek(bcs, w) {
  const k = keeper(w.quirks ?? []);
  const net = Math.max(0, w.feedUnits) / k.feedMult - tune('endurance.feed.BCS_MAINTENANCE') - Math.max(0, w.weekEffort) * tune('endurance.feed.WORK_PER_EFFORT');
  return clampBcs(clampBcs(bcs) + net * tune('endurance.feed.BCS_PER_UNIT'));
}

/** The week's bill in gold units (ER-7 prices the unit). @param {readonly string[]} quirks */
export const feedBill = (feedUnits, quirks = []) => Math.max(0, feedUnits) * tune('endurance.feed.BILL_BASE') * keeper(quirks).feedMult;
