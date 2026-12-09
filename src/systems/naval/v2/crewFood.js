// @ts-check
// NAVAL-V2 6.4 - RATIONS: a count on the boat (the STORES slot's `rations` kind), a ration feeds CREW_PER_HAND men a
// day; the harbour office sells them; at sea one goes a day per six crew; at none the spirits fall twice as fast and
// the mending stops (hungry men do not caulk); the Cook stretches them. No starvation, no deaths - Gentle. Off: the
// larder is never spent and never hungry.
import { CREW_PER_HAND } from '../navalBoarding.js';

export const RATION_PRICE = 12;
export const RATION_FEEDS = CREW_PER_HAND;
export const RATION_DAYS_STOCK = 7;
export const HUNGRY_WEAR_K = 2;
export const HUNGRY_MEND_K = 0;
/** The rations `crew` eat a day (a fraction - the larder is spent continuously). */
export const rationsADay = (crew, stretch = 1) => Math.max(0, crew) / RATION_FEEDS / Math.max(1e-9, stretch);
export function createLarder(rations = 0) {
  const s = { rations: Math.max(0, Number(rations) || 0), eaten: 0 };
  return {
    get rations() { return s.rations; }, get whole() { return Math.floor(s.rations); }, get eaten() { return s.eaten; },
    get hungry() { return s.rations <= 1e-9; },
    /** `days` of sea for `crew` men, the Cook's `stretch` (crewJobs `rations`). Answers what was eaten. */
    spend(days, crew, { stretch = 1, on = true } = {}) {
      if (!on || !(days > 0) || !(crew > 0)) return 0;
      const want = rationsADay(crew, stretch) * days;
      const ate = Math.min(s.rations, want);
      s.rations -= ate; s.eaten += ate;
      return ate;
    },
    buy(n) { const k = Math.max(0, Math.floor(Number(n) || 0)); s.rations += k; return k; },
    /** The wear on spirits (HUNGRY_WEAR_K hungry) and the mending's share (none hungry). */
    wearK: (on = true) => (on && s.rations <= 1e-9 ? HUNGRY_WEAR_K : 1),
    mendK: (on = true) => (on && s.rations <= 1e-9 ? HUNGRY_MEND_K : 1),
    snapshot: () => ({ rations: Math.round(s.rations * 1000) / 1000, eaten: Math.round(s.eaten * 1000) / 1000 }),
    restore(r) { s.rations = Math.max(0, Number(r?.rations) || 0); s.eaten = Math.max(0, Number(r?.eaten) || 0); },
  };
}
/** The office's provisions row: rations to RATION_DAYS_STOCK for her crew, what the purse affords. */
export function rationsRow(larder, crew, purse, { stretch = 1 } = {}) {
  const stock = Math.ceil(rationsADay(crew, stretch) * RATION_DAYS_STOCK - 1e-9);
  const missing = Math.max(0, stock - larder.whole);
  const afford = Math.min(missing, Math.floor(Math.max(0, Number(purse) || 0) / RATION_PRICE));
  return { id: 'rations', have: larder.whole, stock, missing, price: RATION_PRICE, whole: missing * RATION_PRICE, afford, cost: afford * RATION_PRICE };
}
