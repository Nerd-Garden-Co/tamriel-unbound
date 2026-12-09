// @ts-check
// NAVAL-V2 3.6 - LEAKS: a hit below the waterline band adds one (LEAKS_MAX); each floods FLOOD_PER_LEAK_S of her hull
// a second; the flood slows her and settles her; at a whole flood she founders whatever her hull. A crewed ship plugs
// them at the repair order (half at stand, none at the guns or the rail); the Carpenter's worth and hunger scale it;
// a struck ship stops plugging. No leak under HEEL_LEAK_MIN degrees of heel toward the shooter - a ship hove-to upright
// takes none. Off: nothing is added, nothing floods.
import { CREW_ORDERS } from '../shipCrew.js';

export const LEAKS_MAX = 6;
export const FLOOD_PER_LEAK_S = 0.004;
export const FLOOD_WAY = 0.4;
export const FLOOD_DEPTH = 0.5;
export const PLUG_PER_HAND_S = 1 / 25;
export const PLUG_STAND = 0.5;
export const HEEL_LEAK_MIN = 3;
export const ORDER_PLUG = Object.freeze({ [CREW_ORDERS.repair]: 1, [CREW_ORDERS.stand]: PLUG_STAND, [CREW_ORDERS.guns]: 0, [CREW_ORDERS.rail]: 0 });
const r4 = (x) => Math.round(x * 10000) / 10000;
export function createLeaks() {
  const s = { leaks: 0, flood: 0, plug: 0 };
  return {
    get leaks() { return s.leaks; }, get flood() { return s.flood; }, get plug() { return s.plug; },
    /** A holed hit: `heelToward` her heel toward the shooter (degrees). Answers whether a leak was sprung. */
    add(heelToward = null, on = true) {
      const h = heelToward == null ? HEEL_LEAK_MIN : Number(heelToward) || 0;
      if (!on || s.leaks >= LEAKS_MAX || h < HEEL_LEAK_MIN) return false;
      s.leaks += 1;
      return true;
    },
    /**
     * `dt` seconds: the flood rises by her leaks; `hands` at `order` plug (the Carpenter's `plug` worth, hunger's
     * `mendK`, nothing `struck`). Answers 'founder' the step the flood reaches the whole, else null.
     */
    step(dt, { hands = 0, order = CREW_ORDERS.stand, plug = 1, mendK = 1, struck = false, on = true } = {}) {
      if (!on) return null;
      const t = Math.max(0, dt);
      if (s.leaks > 0 && !struck) {
        const rate = Math.max(0, hands) * PLUG_PER_HAND_S * (ORDER_PLUG[order] ?? 0) * Math.max(0, plug) * Math.max(0, mendK);
        s.plug += rate * t;
        while (s.plug >= 1 && s.leaks > 0) { s.plug -= 1; s.leaks -= 1; }
        if (s.leaks === 0) s.plug = 0;
      }
      if (s.leaks > 0 && s.flood < 1) {
        s.flood = Math.min(1, s.flood + s.leaks * FLOOD_PER_LEAK_S * t);
        if (s.flood >= 1) return 'founder';
      }
      return null;
    },
    /** Her way times this. */
    wayK: () => r4(1 - FLOOD_WAY * s.flood),
    /** The share of her sinking depth her pose settles by. */
    depthK: () => r4(s.flood * FLOOD_DEPTH),
    get foundered() { return s.flood >= 1; },
    /** The wire's two columns: leaks 0..6 and the flood in whole percent. */
    wire: () => [s.leaks, Math.max(0, Math.min(100, Math.round(s.flood * 100)))],
    /** A peer's word read back. */
    hear(leaks, pct) { s.leaks = Math.max(0, Math.min(LEAKS_MAX, leaks | 0)); s.flood = Math.max(0, Math.min(1, (Number(pct) || 0) / 100)); },
    /** Made whole at the yard. */
    mend() { s.leaks = 0; s.flood = 0; s.plug = 0; },
    snapshot: () => ({ leaks: s.leaks, flood: r4(s.flood), plug: r4(s.plug) }),
    restore(r) { s.leaks = Math.max(0, Math.min(LEAKS_MAX, r?.leaks | 0)); s.flood = Math.max(0, Math.min(1, Number(r?.flood) || 0)); s.plug = Math.max(0, Number(r?.plug) || 0); },
  };
}
/** The surrender-by-canvas rule: a merchant or a wary pirate with no canvas left strikes; dutiful and bold fight on. */
export const strikesByCanvas = (faction, temper, sailShare, on = true) => on && sailShare <= 0 && (faction === 'merchant' || temper === 'wary');
/** Fire stages: FIRE_STACK fires past FIRE_SHOCK_S = fire shock (no reload, no plugging); past FIRE_LOST_S she is lost. */
export const FIRE_SHOCK_S = 20;
export const FIRE_LOST_S = 45;
export function createFireStages() {
  const s = { atStack: 0 };
  return {
    get atStack() { return s.atStack; },
    /** `dt` with `fires` burning of `stack` at most. Answers 'shock' the step it begins, 'lost' the step she is lost, else null. */
    step(dt, fires, stack, on = true) {
      if (!on) return null;
      const was = s.atStack;
      s.atStack = fires >= stack && stack > 0 ? s.atStack + Math.max(0, dt) : 0;
      if (s.atStack >= FIRE_LOST_S) return 'lost';
      if (was < FIRE_SHOCK_S && s.atStack >= FIRE_SHOCK_S) return 'shock';
      return null;
    },
    get shock() { return s.atStack >= FIRE_SHOCK_S; },
    reset() { s.atStack = 0; },
  };
}
