// @ts-check
// ER-5 (design "Shortcuts by risk tier"): five tiers, each with what it needs and how it fails. A refusal is the
// warning (design: "the horse refuses first; the refusal is the warning"); a failure rolls off the seeded stream so
// both trees fall the same way. The ford's tier rises one in spate (hazards).
import { tune } from './raceTunables.js';
import { tune as tune1 } from './husbandryTunables.js';
import { stream } from './seedStream.js';

export const SHORTCUT_TIERS = Object.freeze([1, 2, 3, 4, 5]);
export const SHORTCUT_EXAMPLES = Object.freeze({ 1: 'ford', 2: 'scree', 3: 'cliff', 4: 'swim', 5: 'dungeon' });

/** What a tier asks of the pair. @param {number} tier @param {{ hardiness?: number, handling?: number, courage?: number, sureFooted?: boolean, snowyRiverSeat?: boolean, fighter?: boolean, braveCore?: boolean, swimKm?: number }} r */
export function shortcutCheck(tier, r = {}) {
  const why = [];
  switch (tier) {
    case 1: if ((r.hardiness ?? 0) < tune('endurance.cut.FORD_HARDINESS')) why.push('hardiness'); break;
    case 2: if ((r.handling ?? 0) + (r.sureFooted ? tune1('endurance.quirk.SURE_FOOTED_HANDLING') : 0) < tune('endurance.cut.SCREE_HANDLING')) why.push('handling'); break;
    case 3: if ((r.courage ?? 0) < tune('endurance.cut.CLIFF_COURAGE')) why.push('courage'); if (!r.snowyRiverSeat) why.push('snowy-river-seat'); break;
    case 4: if ((r.hardiness ?? 0) < tune('endurance.cut.SWIM_HARDINESS')) why.push('hardiness'); if ((r.swimKm ?? 0) > tune('endurance.cut.SWIM_MAX_KM')) why.push('too-far'); break;
    case 5: if (!r.fighter) why.push('fighting-character'); if (!r.braveCore) why.push('brave-horse'); break;
    default: why.push('unknown-tier');
  }
  return { allowed: why.length === 0, why };
}

/** What the tier saves. */
export const shortcutSaves = (tier) => (SHORTCUT_TIERS.includes(tier) ? { km: tune(`endurance.cut.SAVES_KM.${tier}`), min: tune(`endurance.cut.SAVES_MIN.${tier}`) } : { km: 0, min: 0 });

/** The attempt: the check first, then the tier's own outcome - a ford always wets, scree and the cliff roll against the margin over the bar, the swim against Hardiness, the dungeon is foes. @param {number} tier @param {Parameters<typeof shortcutCheck>[1]} r @param {string} seedKey */
export function attemptShortcut(tier, r, seedKey) {
  const check = shortcutCheck(tier, r);
  if (!check.allowed) return { tier, allowed: false, why: check.why, outcome: 'refused', effects: {}, saves: { km: 0, min: 0 } };
  const roll = stream('shortcut', seedKey, String(tier))();
  const saves = shortcutSaves(tier);
  /** @type {Record<string, number|boolean>} */
  let effects = {};
  let outcome = 'through';
  if (tier === 1) effects = { hydration: -tune('endurance.cut.FORD_HYDRATION_SWING'), hrBpm: tune('endurance.cut.FORD_COLD_BPM'), wet: true };
  if (tier === 2) {
    const margin = ((r.handling ?? 0) + (r.sureFooted ? tune1('endurance.quirk.SURE_FOOTED_HANDLING') : 0) - tune('endurance.cut.SCREE_HANDLING')) / 100;
    if (roll > 0.5 + margin) { outcome = 'stumble'; effects = { damage: tune('endurance.cut.SCREE_FAIL_DAMAGE'), stumble: true }; }
  }
  if (tier === 3) {
    const margin = ((r.courage ?? 0) - tune('endurance.cut.CLIFF_COURAGE')) / 100;
    if (roll > 0.5 + margin) {
      const dies = stream('shortcut-fall', seedKey)() < tune('endurance.cut.CLIFF_FALL_DEATH');
      outcome = dies ? 'fall-death' : 'fall';
      effects = { damage: tune('endurance.cut.CLIFF_FALL_DAMAGE'), horseDies: dies, riderInjuryDays: tune('endurance.cut.CLIFF_RIDER_INJURY_DAYS') };
    }
  }
  if (tier === 4) {
    const margin = ((r.hardiness ?? 0) - tune('endurance.cut.SWIM_HARDINESS')) / 100;
    if (roll > 0.5 + margin && stream('shortcut-drown', seedKey)() < tune('endurance.cut.SWIM_DROWN')) { outcome = 'drowned'; effects = { horseDies: true, riderMayDrown: true }; }
    else effects = { hydration: -tune('endurance.cut.FORD_HYDRATION_SWING'), wet: true };
  }
  if (tier === 5) { outcome = 'foes'; effects = { foes: tune('endurance.cut.DUNGEON_FOES') }; }
  return { tier, allowed: true, why: [], outcome, effects, saves: outcome === 'through' || outcome === 'foes' ? saves : { km: 0, min: 0 } };
}

/** Whether a pass by an unknown shortcut's mouth finds it: a Wayfinding roll. */
export const discoveryRoll = (wayfinding, seedKey) => stream('shortcut-find', seedKey)() < tune('endurance.cut.DISCOVER_CHANCE') * (0.5 + Math.min(100, Math.max(0, wayfinding ?? 0)) / 200);
