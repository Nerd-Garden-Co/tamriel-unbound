// @ts-check
// Where the tutorial guide sits in a dungeon: beside the nearest campfire, on the line from the quest marker he is stood at.
import { rulesetRows } from '../rulesetRows.js';
import { tunableOf } from '../../net/rulesetTunables.js';
import { GUIDE_FACTION_ID } from './tutorGuide.js';

export const GUIDE_SEAT_TUNABLES = Object.freeze({
  'start.guide.seat.FIRE_DISTANCE': 1.75,
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** @param {keyof typeof GUIDE_SEAT_TUNABLES} key @param {Readonly<Record<string, number>>|null} [tunables] */
export function tune(key, tunables = rulesetRows()) {
  if (overlay && key in overlay) return overlay[key];
  const d = GUIDE_SEAT_TUNABLES[key];
  if (d === undefined) throw new Error(`guide seat tunable ${key} is not declared`);
  return tunableOf(tunables, key, d);
}
/** @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in GUIDE_SEAT_TUNABLES)) throw new Error(`guide seat tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}

/** The stand is the guide's by the faction id the quest hands every stand (a seated person of any other picture is no one's to move). @param {any} factionId */
export const isGuideStand = (factionId) => factionId === GUIDE_FACTION_ID;

/** The spot FIRE_DISTANCE from the nearest fire, on the fire -> marker line; the marker itself where no fire stands.
 *  @param {number} x @param {number} z @param {ReadonlyArray<{ x: number, z: number }>|null|undefined} fires @returns {[number, number]} */
export function seatBesideFire(x, z, fires) {
  let best = null, bd = Infinity;
  for (const f of fires ?? []) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < bd) { best = f; bd = d; }
  }
  if (!best) return [x, z];
  const want = Math.max(0, tune('start.guide.seat.FIRE_DISTANCE'));
  if (bd < 1e-6) return [x + want, z];
  const k = want / bd;
  return [best.x + (x - best.x) * k, best.z + (z - best.z) * k];
}
