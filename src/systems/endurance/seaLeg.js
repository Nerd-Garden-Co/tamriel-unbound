// @ts-check
// ER-5 (design "Sea legs"; ENDURANCE-PLAN default 5: a timed passage over naval v2 / guild sea with the horse's state
// simulated): the quay is a gate (fit to sail), loading is a mini-game the nervous refuse, the horse keeps ticking
// below deck (stiffening unless walked, the captain's ration, Morale down - double sea-sick, half with Sea legs),
// storms roll for falls, fast ships are cruel ships, the landing wants a walk-out hour, ferries sail on the tide, and
// a strait under a kilometre is the tier-4 shortcut. The voyage's hull and its sailing are NAVAL-H's; this is the horse.
import { tune } from './raceTunables.js';
import { stream } from './seedStream.js';
import { pulseRead } from './gauges.js';

export const SHIPS = Object.freeze(['cutter', 'barge', 'ferry']);
export const RATIONS = Object.freeze(['full', 'half', 'none']);

/** Fit to sail: the pulse under the line and Hydration over the bar. @param {{ hr: number, hydration: number }} g */
export function fitToSail(g) {
  const why = [];
  if (pulseRead(g.hr) !== 'under') why.push('pulse');
  if (g.hydration < tune('endurance.sea.FIT_HYDRATION')) why.push('hydration');
  return { fit: why.length === 0, why };
}

/** Kilometres a day by hull, and the days a leg takes. */
export const shipKmPerDay = (ship) => tune(`endurance.sea.${ship === 'cutter' ? 'CUTTER' : ship === 'barge' ? 'BARGE' : 'FERRY'}_KM_DAY`);
export const sailDays = (km, ship) => Math.max(0, km) / shipKmPerDay(ship);

/** Loading: Nervous, Night-shy and Crazy refuse the gangplank; the Blindfold and Horsemanship at the bar get them aboard; a failure drops the horse in the harbour or hurts a leg. @param {{ core?: string|null, quirks?: readonly string[], blindfold?: boolean, horsemanship?: number }} r @param {string} seedKey */
export function loading(r, seedKey) {
  const refuses = r.core === 'nervous' || r.core === 'crazy' || (r.quirks ?? []).includes('night-shy');
  if (!refuses) return { aboard: true, refused: false, outcome: 'walked-on', effects: {} };
  const skilled = r.blindfold === true && (r.horsemanship ?? 0) >= tune('endurance.sea.LOAD_HORSEMANSHIP');
  if (skilled) return { aboard: true, refused: true, outcome: 'blindfolded', effects: {} };
  const s = stream('loading', seedKey);
  const harbour = s() < tune('endurance.sea.LOAD_FAIL_HARBOUR');
  return { aboard: false, refused: true, outcome: harbour ? 'in-the-harbour' : 'leg-injury', effects: harbour ? { hydration: -tune('endurance.sea.HARBOUR_HYDRATION'), wet: true } : { damage: tune('endurance.sea.LOAD_LEG_DAMAGE') } };
}

/** Below deck for `hours`: stiffening unless walked on deck (a barge), the ration's thirst, the Morale drop, a storm's fall. @param {{ damage: number, hydration: number, morale: number }} g @param {{ ship: string, walked?: boolean, ration?: string, seaSick?: boolean, seaLegs?: boolean, storm?: boolean }} o @param {string} seedKey */
export function seaTick(g, hours, o, seedKey) {
  const h = Math.max(0, hours);
  const walked = o.walked === true && o.ship === 'barge';
  const stiff = walked ? 0 : tune('endurance.sea.STIFFEN_PER_H') * h;
  const ration = o.ration === 'none' ? tune('endurance.sea.RATION_NONE_PER_H') : o.ration === 'half' ? tune('endurance.sea.RATION_HALF_PER_H') : tune('endurance.sea.RATION_FULL_PER_H');
  let morale = tune('endurance.sea.MORALE_PER_H') * h;
  if (o.seaSick) morale *= tune('endurance.sea.SEA_SICK_MULT');
  if (o.seaLegs) morale *= tune('endurance.sea.SEA_LEGS_MULT');
  const fell = o.storm === true && stream('storm', seedKey)() < tune('endurance.sea.STORM_FALL_CHANCE');
  const clamp = (v) => Math.min(100, Math.max(0, v));
  return { gauges: { ...g, damage: clamp(g.damage + stiff + (fell ? tune('endurance.sea.STORM_FALL_DAMAGE') : 0)), hydration: clamp(g.hydration - ration * h), morale: clamp(g.morale - morale) }, stiffened: stiff, fell, hayUnits: tune('endurance.sea.HAY_CARGO_PER_DAY') * h / 24 };
}

/** Sea legs: earned after the voyages. */
export const earnsSeaLegs = (voyages) => voyages >= tune('endurance.sea.SEA_LEGS_VOYAGES');

/** The landing gate wants a walk-out hour before the presentation. */
export const landingWalkOutMin = () => tune('endurance.sea.LANDING_WALK_OUT_MIN');

/** Ferries sail on the tide: Nirn hours waited from `hour` to the next sailing at `sailsAt` or half a day after. */
export function tideWait(hour, sailsAt) {
  const h = ((hour % 24) + 24) % 24, s = ((sailsAt % 24) + 24) % 24, t = tune('endurance.sea.TIDE_WAIT_H');
  const sailings = [s, (s + t) % 24];
  let best = Infinity;
  for (const x of sailings) best = Math.min(best, (x - h + 24) % 24);
  return best;
}

/** The whole passage: fit-to-sail, the loading, the days at sea ticked by the hour, the landing walk-out. @param {any} g @param {{ km: number, ship: string, walked?: boolean, ration?: string, seaSick?: boolean, seaLegs?: boolean, stormHours?: number, core?: string|null, quirks?: readonly string[], blindfold?: boolean, horsemanship?: number }} o @param {string} seedKey */
export function passage(g, o, seedKey) {
  const fit = fitToSail(g);
  if (!fit.fit) return { sailed: false, why: `unfit:${fit.why[0]}`, gauges: g, days: 0, realMinutes: 0, falls: 0 };
  const load = loading(o, seedKey);
  if (!load.aboard) return { sailed: false, why: `loading:${load.outcome}`, gauges: { ...g, hydration: Math.max(0, g.hydration + (load.effects.hydration ?? 0)), damage: Math.min(100, g.damage + (load.effects.damage ?? 0)) }, days: 0, realMinutes: 0, falls: 0 };
  const days = sailDays(o.km, o.ship);
  const hours = Math.ceil(days * 24);
  let out = g, falls = 0;
  for (let h = 0; h < hours; h++) { const t = seaTick(out, 1, { ship: o.ship, walked: o.walked, ration: o.ration, seaSick: o.seaSick, seaLegs: o.seaLegs, storm: h < (o.stormHours ?? 0) }, `${seedKey}:${h}`); out = t.gauges; if (t.fell) falls++; }
  return { sailed: true, why: null, gauges: out, days, realMinutes: days * 24 * 60 / tune('endurance.clock.NIRN_MIN_PER_REAL_MIN'), falls, walkOutMin: landingWalkOutMin() };
}
