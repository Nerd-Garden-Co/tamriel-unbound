// @ts-check
// REGION BOSSES B1: THE MECHANICS CATALOGUE - FF14/WoW raid mechanics and ESO world-boss moves as attack rows in the
// gate's own shape (wire id first), so every telegraph, verdict, judge and bar callout reads them as it reads the
// Warden's. The summon, the enrage and the reset are the clock's steps, not rows (RB_STEPS). Pure tables and choice.
import { POOLS, LEAP_AIR_MS, REPEAT_MAX } from '../gate/gateBrain.js';
import { RB_P2_WINDUP, RB_DRINK_EVERY_MS, RB_DRINK_BELOW, RB_SLAM_PUSH_M, RB_SLAM_PUSH_P2_M, RB_SLAM_PUSH_SIG_M, rbEnrageOf } from './rbLaw.js';

/**
 * @typedef {{ id: number, key: string, name: string, windup: number, active: number, recover: number,
 *   shape: 'cone'|'lane'|'disc'|'discs'|'ring'|'none', aim: 'target'|'self'|'players'|'mark'|'all'|'top'|'point',
 *   pct: number, base: number, el: string|null, phase: number, range: number, w: number, minGap: number,
 *   r?: number, arc?: number, width?: number, len?: number, r0?: number, r1?: number, max?: number, push?: number,
 *   pool?: typeof POOLS[keyof typeof POOLS], split?: number, plate?: string, heal?: number, breakAt?: number }} RbAttack
 */
/** @type {Readonly<Record<'heavy'|'charge'|'slam'|'line'|'donut'|'circles'|'stack'|'spread'|'buster'|'drink'|'sig'|'leap', RbAttack>>} */
export const RB_ATTACKS = Object.freeze({
  heavy:   Object.freeze({ id: 0,  key: 'heavy',   name: 'Heavy Blow',         windup: 1500, active: 200, recover: 900,  shape: 'cone',  r: 7, arc: 100, pct: 0.40, base: 12, el: null, aim: 'target', phase: 1, range: 7, w: 3, minGap: 0 }),
  charge:  Object.freeze({ id: 1,  key: 'charge',  name: 'Charge',             windup: 1200, active: 900, recover: 1200, shape: 'lane',  width: 3.5, len: 22, pct: 0.40, base: 12, el: null, aim: 'target', phase: 1, range: 40, w: 2, minGap: 8 }),
  slam:    Object.freeze({ id: 2,  key: 'slam',    name: 'Ground Slam',        windup: 1600, active: 200, recover: 1700, shape: 'disc',  r: 8, pct: 0.35, base: 12, el: null, aim: 'self', phase: 1, range: 5, w: 2, minGap: 0, push: RB_SLAM_PUSH_M }),
  line:    Object.freeze({ id: 3,  key: 'line',    name: 'Rending Line',       windup: 2200, active: 300, recover: 900,  shape: 'lane',  width: 3, len: 30, pct: 0.55, base: 14, el: null, aim: 'target', phase: 1, range: 40, w: 2, minGap: 0 }),
  donut:   Object.freeze({ id: 4,  key: 'donut',   name: 'Shattering Ring',    windup: 2200, active: 300, recover: 1900, shape: 'ring',  r0: 5, r1: 16, pct: 0.55, base: 14, el: null, aim: 'self', phase: 2, range: 40, w: 1, minGap: 0 }),
  circles: Object.freeze({ id: 5,  key: 'circles', name: 'Falling Ruin',       windup: 2000, active: 300, recover: 900,  shape: 'disc',  r: 3.5, max: 5, pct: 0.40, base: 9, el: 'fire', aim: 'players', phase: 1, range: 40, w: 2, minGap: 0, pool: POOLS.hellfire }),
  stack:   Object.freeze({ id: 6,  key: 'stack',   name: 'Gathering Doom',     windup: 3000, active: 300, recover: 900,  shape: 'disc',  r: 5, pct: 0.90, base: 20, el: null, aim: 'mark', phase: 2, range: 40, w: 2, minGap: 0, split: 0.15 }),
  spread:  Object.freeze({ id: 7,  key: 'spread',  name: 'Scattering Doom',    windup: 2500, active: 300, recover: 900,  shape: 'discs', r: 4, pct: 0.45, base: 12, el: null, aim: 'all', phase: 2, range: 40, w: 2, minGap: 0 }),
  buster:  Object.freeze({ id: 8,  key: 'buster',  name: 'Executioner',        windup: 2500, active: 200, recover: 1200, shape: 'disc',  r: 3, pct: 0.85, base: 20, el: null, aim: 'top', phase: 2, range: 40, w: 1, minGap: 0, plate: 'red' }),
  drink:   Object.freeze({ id: 9,  key: 'drink',   name: 'Draught of Mending', windup: 4000, active: 0, recover: 600,    shape: 'none',  pct: 0, base: 0, el: null, aim: 'self', phase: 1, range: 999, w: 0, minGap: 0, heal: 0.12, breakAt: 0.03 }),
  sig:     Object.freeze({ id: 10, key: 'sig',     name: 'Signature',          windup: 2400, active: 300, recover: 600,  shape: 'ring',  r0: 4, r1: 16, pct: 0.58, base: 14, el: null, aim: 'self', phase: 99, range: 999, w: 0, minGap: 0 }),
  leap:    Object.freeze({ id: 11, key: 'leap',    name: 'Plunging Leap',      windup: 1500, active: 300, recover: 1500, shape: 'disc',  r: 6, pct: 0.45, base: 12, el: null, aim: 'point', phase: 1, range: 40, w: 2, minGap: 10 }),
});
export const RB_ATTACK_BY_ID = Object.freeze(Object.values(RB_ATTACKS).sort((a, b) => a.id - b.id));
export const RB_ATTACK_KEYS = Object.freeze(RB_ATTACK_BY_ID.map((a) => a.key));
/** The clock's own steps, by the frame each says. */
export const RB_STEPS = Object.freeze({
  summon: Object.freeze({ key: 'summon', frame: 'wave', on: 'hp' }),
  enrage: Object.freeze({ key: 'enrage', frame: 'enr', on: 'clock' }),
  reset: Object.freeze({ key: 'reset', frame: 'reset', on: 'clock' }),
});
/** What answers each mechanic - the bar's callout and the tutorial's line. */
export const RB_COUNTERPLAY = Object.freeze({
  heavy: 'step out of the cone; a Shield halves it', charge: 'sidestep the lane', slam: 'leave the disc - the push throws you out of it',
  line: 'step off the line', donut: 'stand at its feet, or past the ring', circles: 'keep moving; the ground burns after',
  stack: 'stack on the marked fighter - three make it a third', spread: 'spread four metres apart', buster: 'the marked tank wards or steps out; nobody stands with them',
  drink: 'burst it while it drinks; kill its casters first', sig: 'stand at its feet, or past the ring', leap: 'move off the landing',
  summon: 'kill the casters first, then the kin', enrage: 'finish it, or let it reset', reset: 'stand in the ring - thirty seconds empty resets it',
});
/** The leap's flight (the gate's). */
export { LEAP_AIR_MS };
/** The phase's turn: the signature cast under the ward, then wave 2. A row's `signature2` is cast after the signature
 *  (`rbTurnOf`). */
export const RB_PHASE_TURN = Object.freeze({ 2: Object.freeze([Object.freeze({ a: 'sig' }), Object.freeze({ wave: 2 })]) });
/** The turn's entries for a row: the liches' line twice, the Giant's slam with the harder push, before the wave. */
export function rbTurnOf(phase, signature2 = null) {
  const base = RB_PHASE_TURN[phase] ?? [];
  if (!signature2 || !RB_ATTACKS[signature2]) return base.map((e) => ({ ...e }));
  const extra = signature2 === 'line' ? [{ a: 'line' }, { a: 'line', turn: Math.PI / 2 }] : signature2 === 'slam' ? [{ a: 'slam', push: RB_SLAM_PUSH_SIG_M }] : [{ a: signature2 }];
  return [{ ...base[0] }, ...extra, ...base.slice(1).map((e) => ({ ...e }))];
}

/** An attack's wind-up in a phase under an enrage step - the turn's signature is never shortened. */
export function rbWindupOf(A, phase, enr = 0) {
  if (A === RB_ATTACKS.sig) return A.windup;
  return Math.round(A.windup * (phase >= 2 ? RB_P2_WINDUP : 1) * rbEnrageOf(enr).windup);
}
/** The slam's push in metres: the turn's own, the second phase's harder, else the row's. */
export const rbPushOfEntry = (phase, entry = null) => (Number.isFinite(entry?.push) ? entry.push : phase >= 2 ? RB_SLAM_PUSH_P2_M : RB_SLAM_PUSH_M);

/** The set's keys this phase. */
export const rbSetKeys = (set, phase) => (phase >= 2 ? set?.p2 : set?.p1) ?? [];
/** The drink is cast, not chosen: once per RB_DRINK_EVERY_MS, under RB_DRINK_BELOW of its health, by a set that has it. */
export const rbDrinkDue = (set, phase, frac, sinceDrink) => rbSetKeys(set, phase).includes('drink') && frac < RB_DRINK_BELOW && sinceDrink >= RB_DRINK_EVERY_MS;

/**
 * The attacks a row's set allows this phase against a target `gap` metres past the body, `near` living fighters inside
 * the slam - the last used left out when anything else is open, and never REPEAT_MAX+1 times running (the body walks in).
 * @param {{p1: string[], p2: string[]}} set @param {number} phase @param {number} gap @param {number} near @param {number} lastA @param {number} run
 */
export function rbAttacksFor(set, phase, gap, near, lastA = -1, run = 1) {
  const out = [];
  for (const k of rbSetKeys(set, phase)) {
    const a = RB_ATTACKS[k];
    if (!a || a.w <= 0 || gap > a.range || (a.minGap > 0 && gap < a.minGap) || (a === RB_ATTACKS.slam && near < 1)) continue;
    out.push(a);
  }
  const fresh = out.filter((a) => a.id !== lastA);
  return fresh.length ? fresh : run >= REPEAT_MAX ? [] : out;
}
