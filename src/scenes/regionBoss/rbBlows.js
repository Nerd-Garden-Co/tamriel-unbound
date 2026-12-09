// @ts-check
// REGION BOSSES B3: THE MECHANICS ON MY FEET - every word in flight judged on this machine at its landing (co-op's law:
// the relay never learns who it struck, bossRef counts the plain blows), the share of my own health and its base
// through the one door every blow lands by, an element's through my saving throw; the stack's split by the bodies in
// its disc, the spread's by the discs I stand in, the slam's push on the motor; the burning ground after the circles
// biting each POOL_TICK_MS I stand in it. The spots a stack or a buster lands on follow the MARKED BODY'S CURRENT FEET
// (the peers' - the relay's trails do the same). Every seam in `deps`, so it runs in Node under the tests.
import { strikeDamage, savedShare, poolUnder } from '../../net/gate/gateStrike.js';
import { POOL_TICK_MS } from '../../net/gate/gateBrain.js';
import { RB_ATTACKS } from '../../net/regionBoss/rbMechanics.js';
import { rbAttackOf, rbInAttack, rbSpreadCount, rbPushOf, rbStrikeVerdict, rbBlowOf, rbLandingPools } from '../../net/regionBoss/rbStrike.js';
import { rbPushVelocity } from '../../render/regionBoss/rbTelegraph.js';

/** The words. */
export const RB_BLOWS_TEXT = Object.freeze({ burning: 'burning ground' });
/** How many judged words are remembered (a fight's numbers begin again at a reset). */
export const RB_MARKS_KEPT = 32;

/**
 * THE SPOTS a word's discs stand on now: the stack's and the buster's at the marked body's feet (`mk` names the subs;
 * `bodies` every body in the ring this frame as `[sub, x, z]`, mine among them), the spread's at every marked body's,
 * the rest the word's own. Pure. Answers `{ spots, k }` - `k` the bodies in the stack's disc (the split's; me at
 * (px, pz) counted once, by my sub `me` when `bodies` names me), 1 otherwise.
 * @param {any} atk @param {ReadonlyArray<[string, number, number]>} bodies @param {number} px @param {number} pz @param {string|null} [me]
 */
export function rbSpotsOf(atk, bodies, px, pz, me = null) {
  const A = rbAttackOf(atk);
  if (!A || !Array.isArray(atk.mk) || !atk.mk.length) return { spots: atk?.tg ?? [], k: 1 };
  if (A !== RB_ATTACKS.stack && A !== RB_ATTACKS.buster && A !== RB_ATTACKS.spread) return { spots: atk.tg ?? [], k: 1 };
  const spots = atk.mk.map((sub, i) => { const b = bodies.find((q) => q[0] === sub); return b ? [b[1], b[2]] : atk.tg?.[i] ?? null; }).filter(Boolean);
  if (A !== RB_ATTACKS.stack || !spots.length) return { spots, k: 1 };
  const [sx, sz] = spots[0];
  let k = 0;
  for (const b of bodies) if (Math.hypot(b[1] - sx, b[2] - sz) <= A.r) k++;
  if (!bodies.some((b) => b[0] === me) && Math.hypot(px - sx, pz - sz) <= A.r) k++;
  return { spots, k: Math.max(1, k) };
}

/**
 * @param {{ player: () => any, strike: (dmg: number, how: any) => void, save?: (e: any, el: string) => number,
 *   motor?: { blowPush?: (vx: number, vz: number) => void }|null, say?: (t: string) => void, sound?: (key: string, at: number[]) => void, me?: () => (string|null) }} deps
 *   `strike(dmg, {name, el})` the door every blow lands by; `save(e, el)` the throw against an element (0..100); `me()` my sub among the bodies.
 */
export function createRbBlows({ player, strike, save = () => 100, motor = null, say = () => {}, sound = () => {}, me = () => null }) {
  /** each word by its number: judged, landed */
  const marks = new Map();
  let prevT = null, pools = [], inFire = false, burnAt = -Infinity, outAt = -Infinity, fightKey = '';
  function land(blow, e) {
    let dmg = strikeDamage(blow.pct, e.maxHealth, blow.base);
    if (blow.saved && blow.el) dmg = savedShare(dmg, save(e, blow.el));
    strike(dmg, { name: blow.name, el: blow.el ?? null });
    return dmg;
  }
  return {
    /**
     * One frame: the word in flight judged on my feet (`px, pz` the ring's frame; null: not in the ring, nothing judged),
     * `bodies` every body in the ring, the pools laid at a circles' landing and burning under me. Answers what landed
     * on me this frame (the tests').
     * @param {any} s @param {number} t @param {number[]|null} at @param {ReadonlyArray<[string, number, number]>} bodies
     */
    frame(s, t, at, bodies = []) {
      const out = [];
      const key = s ? `${s.g}:${s.s}:${s.resets | 0}` : '';
      if (key !== fightKey) { fightKey = key; marks.clear(); pools = []; inFire = false; }
      const t0 = prevT ?? t;
      prevT = t;
      const e = player(), alive = !!e && e.health > 0;
      if (s && s.g !== null && !s.fell && s.atk) {
        const atk = s.atk, A = rbAttackOf(atk);
        let m = marks.get(atk.i);
        if (!m) { m = { done: false, landed: false }; marks.set(atk.i, m); if (marks.size > RB_MARKS_KEPT) marks.delete(marks.keys().next().value); }
        if (A && !m.landed && t >= atk.at) { m.landed = true; pools.push(...rbLandingPools(atk, s.el ?? 'fire')); }
        if (A && !m.done && at && alive) {
          const { spots, k } = rbSpotsOf(atk, bodies, at[0], at[1], me());
          const v = rbStrikeVerdict(atk, at[0], at[1], t, t0, s.body, spots);
          if (v !== 'wait') {
            m.done = true;
            if (v === 'hit') {
              const kk = A === RB_ATTACKS.spread ? rbSpreadCount(atk, at[0], at[1], spots) : k;
              const blow = rbBlowOf(atk, s.el, s.enr, kk);
              if (blow) {
                const dmg = land(blow, e);
                out.push({ name: blow.name, dmg, el: blow.el });
                const push = rbPushOf(atk, at[0], at[1]);
                if (push) { const vel = rbPushVelocity(push.m); motor?.blowPush?.(push.ux * vel, push.uz * vel); out[out.length - 1].push = push; }
              }
            }
          }
        }
      }
      // the burning ground: a bite each tick I stand in it, the first a tick after I stepped in (the gate's law)
      if (pools.length) pools = pools.filter((p) => t < p.until);
      if (!pools.length || !at || !alive || !s || s.fell) { inFire = false; return out; }
      const p = poolUnder(pools, at[0], at[1], t);
      if (!p) { if (inFire) { inFire = false; outAt = t; } return out; }
      if (!inFire) { inFire = true; if (t - outAt >= POOL_TICK_MS) { burnAt = t; sound('burn', at); return out; } }
      if (t - burnAt < POOL_TICK_MS) return out;
      burnAt = t;
      const dmg = land({ pct: p.pct, base: p.base, el: p.el ?? null, name: RB_BLOWS_TEXT.burning, saved: !!p.el }, e);
      out.push({ name: RB_BLOWS_TEXT.burning, dmg, el: p.el ?? null });
      return out;
    },
    /** The name of the blow still to land on my feet, for the bar's MOVE - null when none would. */
    aimedAt(s, t, at, bodies = []) {
      if (!s || s.g === null || s.fell || !s.atk || !at || t >= s.atk.at) return null;
      const A = rbAttackOf(s.atk);
      if (!A || A.shape === 'none') return null;
      const { spots } = rbSpotsOf(s.atk, bodies, at[0], at[1], me());
      return rbInAttack(s.atk, at[0], at[1], s.body, spots) ? A.name : null;
    },
    pools: () => pools,
    burning: () => inFire,
    state: () => ({ pools: pools.length, inFire, marks: [...marks.entries()].map(([i, m]) => ({ i, ...m })) }),
    leave() { marks.clear(); pools = []; inFire = false; prevT = null; fightKey = ''; },
  };
}
