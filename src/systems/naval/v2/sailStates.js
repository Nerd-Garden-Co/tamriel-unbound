// @ts-check
// NAVAL-V2 3.2 - SAIL STATES: five states on the existing more/less-sail ladder (comeSailAway.js MoreSail/LessSail):
// stowed, easy (fore-and-aft only - the galleon's battle sail), half, full, and hove-to beside the ladder. The canvas
// share multiplies wayScale's canvas before the hurts; the turn bonus multiplies steerage's output; at `easy` a fire
// takes half the canvas it would (the historical reason for battle sails). Off: every share 1, every bonus 1.
import { FIRE_SAIL } from '../navalDamage.js';
import { t } from '../../textManager.js';

export const SAIL_LADDER = Object.freeze(['stowed', 'easy', 'half', 'full']);
export const HOVE_TO = 'hove';
export const SAIL_STATES = Object.freeze({
  stowed: Object.freeze({ key: 'stowed', canvas: 0, turn: 1, fire: 1, get label() { return t('naval.v2.sail.stowed', 'Sails stowed'); } }),
  easy: Object.freeze({ key: 'easy', canvas: 0.35, turn: 1.25, fire: 0.5, get label() { return t('naval.v2.sail.easy', 'Easy sail'); } }),
  half: Object.freeze({ key: 'half', canvas: 0.6, turn: 1.15, fire: 1, get label() { return t('naval.v2.sail.half', 'Half sail'); } }),
  full: Object.freeze({ key: 'full', canvas: 1, turn: 1, fire: 1, get label() { return t('naval.v2.sail.full', 'All sail'); } }),
  hove: Object.freeze({ key: 'hove', canvas: 0, turn: 1, fire: 1, get label() { return t('naval.v2.sail.hove', 'Hove to'); } }),
});
/** The captains' engage sail: the half state, so they turn as the player does at battle sail. */
export const ENGAGE_SAILS = 0.6;
/** A rung's change takes this long with no Bosun (s); the Bosun's worth (crewJobs `trim`) scales it. */
export const SAIL_CHANGE_S = 3;
const index = (key) => SAIL_LADDER.indexOf(key);
export const stateOf = (key) => SAIL_STATES[key] ?? SAIL_STATES.full;
/** One rung more sail: hove-to and stowed both climb to easy; full stays (the ladder says "All sail is set"). */
export function moreSail(key) {
  if (key === HOVE_TO) return 'easy';
  const i = index(key);
  return i < 0 ? 'easy' : SAIL_LADDER[Math.min(SAIL_LADDER.length - 1, i + 1)];
}
/** One rung less: hove-to stays hove-to (heaveTo is its own toggle); stowed stays. */
export function lessSail(key) {
  if (key === HOVE_TO) return HOVE_TO;
  const i = index(key);
  return i < 0 ? 'half' : SAIL_LADDER[Math.max(0, i - 1)];
}
/** The ladder walked from `key` by `steps` (negative down). */
export function walk(key, steps) {
  let k = key;
  for (let i = 0; i < Math.abs(steps | 0); i++) k = steps > 0 ? moreSail(k) : lessSail(k);
  return k;
}
/** The state Come Sail Away stands today (v1's three): stowed, raised fore-and-aft only (easy), all (full); hove-to. */
export function stateOfCsa({ sailPosition = 0, squareStowed = true, hasSquare = false, heaveTo = false } = {}) {
  if (heaveTo) return HOVE_TO;
  if (sailPosition === 0) return 'stowed';
  return hasSquare && squareStowed ? 'easy' : 'full';
}
/** What the share of a sail state multiplies the canvas by (off: 1 - the mod's own states carry it). */
export const canvasShare = (key, on) => (on ? stateOf(key).canvas : 1);
/** The sail state's bonus on the helm's steerage (off: 1). */
export const turnBonus = (key, on) => (on ? stateOf(key).turn : 1);
/** The canvas a second a fire takes at a state (navalDamage FIRE_SAIL at full; half at easy). */
export const fireSailShare = (key, on) => FIRE_SAIL * (on ? stateOf(key).fire : 1);
/** A captain's sail share in `engage` under v2 (off: the one he had). */
export const engageSails = (had, on) => (on ? ENGAGE_SAILS : had);
/** How long a rung's change takes: SAIL_CHANGE_S times the Bosun's trim worth. */
export const changeSeconds = (trim = 1, on = true) => (on ? Math.round(SAIL_CHANGE_S * trim * 100) / 100 : 0);
/**
 * The rung change in flight: `{ from, to, t }` stepped by dt; answers the state once arrived. A change ordered
 * mid-change restarts from the rung reached (no free rungs).
 */
export function createSailChange() {
  const s = { state: 'full', to: null, t: 0, need: 0 };
  return {
    get state() { return s.state; }, get to() { return s.to; }, get t() { return s.t; },
    get changing() { return s.to !== null; },
    order(to, seconds) {
      if (to === s.state && s.to === null) return false;
      if (to === s.state) { s.to = null; s.t = 0; return true; }
      s.to = to; s.t = 0; s.need = Math.max(0, seconds);
      if (s.need === 0) { s.state = to; s.to = null; }
      return true;
    },
    step(dt) {
      if (s.to === null) return null;
      s.t += Math.max(0, dt);
      if (s.t >= s.need) { s.state = s.to; s.to = null; s.t = 0; return s.state; }
      return null;
    },
    /** The canvas as it changes: eased between the two rungs' shares. */
    canvasNow(on) {
      if (!on) return 1;
      if (s.to === null) return stateOf(s.state).canvas;
      const k = s.need > 0 ? Math.min(1, s.t / s.need) : 1;
      return Math.round((stateOf(s.state).canvas + (stateOf(s.to).canvas - stateOf(s.state).canvas) * k) * 10000) / 10000;
    },
    snapshot: () => ({ ...s }),
    restore: (r) => { s.state = SAIL_STATES[r?.state] ? r.state : 'full'; s.to = r?.to && SAIL_STATES[r.to] ? r.to : null; s.t = Number(r?.t) || 0; s.need = Number(r?.need) || 0; },
  };
}
