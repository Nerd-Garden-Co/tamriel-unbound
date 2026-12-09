// @ts-check
// TH2-5 — THE HOST'S THIEVING LAW (pure core): the target ladder, the lift against a target, the fence, the jobs.
// The scene host drives `thiefLiftTarget` on an interaction; the flag, the fenced gain and the suspect window come
// back ready to apply. Pure, no clock/DOM/network - both ends import it.

import { thiefLift, thiefFenceValue, thiefRankOf, THIEF_FLAG_NONE, THIEF_FLAG_CRIMINAL, THIEF_SUSPECT_S, fenceBuyOk } from './thiefLaw.js';

/** THE TARGET LADDER (Runescape's, Daggerfall's rooms): each rung's awareness, its default weight and its worth. */
export const THIEF_TARGETS = Object.freeze({
  npc:    { awareness: 20, value: 25,  weight: 1 },   // a mark's pocket - coins, a small item
  stall:  { awareness: 35, value: 80,  weight: 3 },   // a market stall - goods
  chest:  { awareness: 50, value: 200, weight: 6 },   // a locked chest - valuables
  player: { awareness: 60, value: 100, weight: 0 },   // a living player - the piece's own weight and worth ride in
});

/** THE LIFT AGAINST A TARGET: the two rolls, the flag, the fenced gain, and the suspect window. A target whose own
 *  weight or worth is passed overrides the ladder's (a player's specific piece). `gained` is the fence's cut, never
 *  the piece's full worth. */
export function thiefLiftTarget({ thieving, kind = 'npc', weight = 0, value = null, distance = 1, rand = Math.random }) {
  const t = THIEF_TARGETS[kind] ?? THIEF_TARGETS.npc;
  const lift = thiefLift({ thieving, weight: weight > 0 ? weight : t.weight, distance, awareness: t.awareness, rand });
  const flag = lift.stole ? THIEF_FLAG_NONE : THIEF_FLAG_CRIMINAL;
  const gained = lift.stole ? fencePrice(value != null ? value : t.value) : 0;
  return { ...lift, kind, flag, gained, suspectS: lift.stole ? THIEF_SUSPECT_S : 0 };
}

/** THE FENCE: the cut a stolen piece sells for - the only buyer, never its full worth. */
export const fencePrice = (worth) => thiefFenceValue(worth);

/** THE FENCE'S OFFER: `{ ok, price }` at the cut, or `{ ok: false }` for a piece it won't take. The vendor's one call -
 *  the accept gate and the price in the same answer. */
export function fenceOffer(piece, worth = 0) {
  if (!fenceBuyOk(piece)) return { ok: false };
  return { ok: true, price: fencePrice(worth) };
}

/** THE JOBS (the ES Thieves Guild missions as the board's contracts): pickpocket a mark, burglarize a house, plant a
 *  frame, then the heist. Each pays fenced value and opens the next. */
export const THIEF_JOB_KINDS = Object.freeze(['pickpocket', 'burglary', 'frame', 'heist']);
export const THIEF_JOB_TABLE = Object.freeze({
  pickpocket: { reward: 50,  next: 'burglary' },
  burglary:   { reward: 100, next: 'frame' },
  frame:      { reward: 200, next: 'heist' },
  heist:      { reward: 500, next: null },
});
export function thiefJobOf(kind, { fenced = 0 } = {}) {
  const k = THIEF_JOB_KINDS.includes(kind) ? kind : 'pickpocket';
  return { kind: k, ...THIEF_JOB_TABLE[k], rank: thiefRankOf(fenced).name };
}
