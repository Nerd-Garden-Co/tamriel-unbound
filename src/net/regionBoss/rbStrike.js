// @ts-check
// REGION BOSSES B1: WHERE A MECHANIC LANDS - the gate's strike geometry (net/gate/gateStrike.js) over RB_ATTACKS, with the
// laws the catalogue adds: the stack's split, the spread's many discs, the slam's push, the marks' discs following the
// marked bodies to the landing (`spots` - the client's peers, the relay's trails). Co-op's law stands: the struck
// player's own machine decides, bossRef counts the plain blows. The ring's frame: metres about its centre. Pure.
import { STRIKE_LATE_MS } from '../gate/gateStrike.js';
import { segmentDistance } from '../../world/segment.js';
import { RB_ATTACKS, RB_ATTACK_BY_ID, LEAP_AIR_MS, rbWindupOf } from './rbMechanics.js';
import { RB_BODY, RB_STACK_MIN_SHARE, RB_SLAM_PUSH_MS, rbEnrageOf } from './rbLaw.js';

export { STRIKE_LATE_MS };
const DEG = Math.PI / 180;
const wrap = (a) => { let x = (a + Math.PI) % (2 * Math.PI); if (x < 0) x += 2 * Math.PI; return x - Math.PI; };
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/** The attack a wire word names. */
export const rbAttackOf = (atk) => RB_ATTACK_BY_ID[atk?.a] ?? null;

/**
 * Is (px, pz) inside the word's shape? `body` the boss's (RB_BODY, its tier's), `spots` where the discs are centred at the
 * landing - the word's own `tg` by default; the stack's one mark and the buster's top moved with the body they mark.
 *   cone  - within `r` of where it stood, `arc` about its facing (its own body always in it)
 *   disc  - self: its feet; point: the first spot; players/mark/top: any spot
 *   discs - any spot (the spread's many; rbSpreadCount says how many)
 *   lane  - half its width (the body's at least) of the line to its end
 *   ring  - between r0 and r1 of where it stood
 *   none  - nowhere (the drink)
 */
export function rbInAttack(atk, px, pz, body = RB_BODY.T1, spots = atk?.tg) {
  const A = rbAttackOf(atk);
  if (!A || !Number.isFinite(px) || !Number.isFinite(pz)) return false;
  const dx = px - atk.x, dz = pz - atk.z, d = Math.hypot(dx, dz), S = Array.isArray(spots) ? spots : [];
  switch (A.shape) {
    case 'cone': return d <= A.r && (d <= body.r || Math.abs(wrap(Math.atan2(dx, dz) - atk.yw)) <= (A.arc / 2) * DEG);
    case 'disc': return A.aim === 'self' ? d <= A.r : (A.aim === 'point' ? S.slice(0, 1) : S).some((p) => dist(px, pz, p[0], p[1]) <= A.r);
    case 'discs': return S.some((p) => dist(px, pz, p[0], p[1]) <= A.r);
    case 'lane': { const e = S[0]; return !!e && segmentDistance(px, pz, atk.x, atk.z, e[0], e[1]) <= Math.max(A.width / 2, body.r); }
    case 'ring': return d >= A.r0 && d <= A.r1;
    default: return false;
  }
}
/** The spread: how many of its discs hold (px, pz) - each is a share. */
export function rbSpreadCount(atk, px, pz, spots = atk?.tg) {
  const A = rbAttackOf(atk);
  if (A !== RB_ATTACKS.spread || !Number.isFinite(px) || !Number.isFinite(pz)) return 0;
  return (Array.isArray(spots) ? spots : []).filter((p) => dist(px, pz, p[0], p[1]) <= A.r).length;
}
/** The stack's share each of `k` bodies in the disc takes: the whole split, never under RB_STACK_MIN_SHARE. */
export const rbStackShare = (k, pct = RB_ATTACKS.stack.pct) => Math.max(RB_STACK_MIN_SHARE, pct / Math.max(1, k));
/** The slam's push on a body at (px, pz) inside its disc: a unit vector out from its feet (its facing for one at the
 *  centre), the metres (the word's `ps`, else the row's) and the span - the client's motor moves the body; null outside. */
export function rbPushOf(atk, px, pz) {
  const A = rbAttackOf(atk);
  if (!A || !Number.isFinite(A.push) || !rbInAttack(atk, px, pz)) return null;
  const dx = px - atk.x, dz = pz - atk.z, d = Math.hypot(dx, dz);
  const ux = d > 1e-6 ? dx / d : Math.sin(atk.yw), uz = d > 1e-6 ? dz / d : Math.cos(atk.yw);
  const m = Number.isFinite(atk.ps) ? atk.ps : A.push;
  return { ux: r3(ux), uz: r3(uz), m, ms: RB_SLAM_PUSH_MS, tx: r3(px + ux * m), tz: r3(pz + uz * m) };
}
const r3 = (v) => Math.round(v * 1000) / 1000;

/** Where the charge's head stands at `now`, or null outside its run. */
export function rbChargeHead(atk, now) {
  const A = rbAttackOf(atk), e = atk?.tg?.[0];
  if (A !== RB_ATTACKS.charge || !e || now < atk.at || now > atk.at + A.active) return null;
  const k = Math.min(1, (now - atk.at) / A.active);
  return [atk.x + (e[0] - atk.x) * k, atk.z + (e[1] - atk.z) * k];
}
/** Does the charge strike (px, pz) between `prev` and `now` - the gate's sweep law. */
export function rbChargeStrikes(atk, px, pz, now, prev = -Infinity, body = RB_BODY.T1) {
  const A = RB_ATTACKS.charge;
  if (rbAttackOf(atk) !== A || now < atk.at || prev > atk.at + A.active) return false;
  const a = rbChargeHead(atk, Math.max(prev, atk.at)), b = rbChargeHead(atk, Math.min(now, atk.at + A.active));
  if (!a || !b) return false;
  return segmentDistance(px, pz, a[0], a[1], b[0], b[1]) <= Math.max(A.width / 2, body.r);
}
/** Where the leap carries the body at `now` (the gate's law, LEAP_AIR_MS before the landing), or null on the floor. */
export function rbLeapAt(atk, now) {
  const e = atk?.tg?.[0];
  if (rbAttackOf(atk) !== RB_ATTACKS.leap || !e || !(now >= atk.at - LEAP_AIR_MS)) return null;
  const k = Math.min(1, (now - (atk.at - LEAP_AIR_MS)) / LEAP_AIR_MS);
  return [atk.x + (e[0] - atk.x) * k, atk.z + (e[1] - atk.z) * k];
}

/**
 * THE VERDICT on the struck player's machine at `now` (`prev` the frame before): 'hit' | 'miss' | 'wait'. The charge over
 * its run; every other mechanic at the first frame at or past its landing, inside its shape or not; met later than
 * STRIKE_LATE_MS past its span, a miss. The drink strikes nobody.
 * @returns {'hit'|'miss'|'wait'}
 */
export function rbStrikeVerdict(atk, px, pz, now, prev = -Infinity, body = RB_BODY.T1, spots = atk?.tg) {
  const A = rbAttackOf(atk);
  if (!A || !Number.isFinite(atk.at) || A.shape === 'none') return 'miss';
  if (now < atk.at) return 'wait';
  if (now > atk.at + Math.max(A.active, 1) + STRIKE_LATE_MS) return 'miss';
  if (A === RB_ATTACKS.charge) return rbChargeStrikes(atk, px, pz, now, prev, body) ? 'hit' : now >= atk.at + A.active ? 'miss' : 'wait';
  return rbInAttack(atk, px, pz, body, spots) ? 'hit' : 'miss';
}

/** What a mechanic does to one it strikes: the share of their own maximum and the points beside it under the enrage
 *  step `enr`, the element (the circles burn with the boss's own, `el`; the rest are plain), whether a saving throw
 *  answers it; the stack's share split by `k` in its disc, the spread's by the discs stood in (`k`). */
export function rbBlowOf(atk, el = null, enr = 0, k = 1) {
  const A = rbAttackOf(atk);
  if (!A || A.shape === 'none') return null;
  const E = rbEnrageOf(enr);
  const element = A.el === 'fire' && el ? el : A.el;
  const pct = A === RB_ATTACKS.stack ? rbStackShare(k, A.pct) : A === RB_ATTACKS.spread ? A.pct * Math.max(0, k) : A.pct;
  return { pct: pct * E.pct, base: Math.round(A.base * E.pct), el: element, name: A.name, saved: element != null };
}
/** The burning ground a landing leaves (the circles'): one pool under each spot, the boss's element. */
export function rbLandingPools(atk, el = 'fire') {
  const A = rbAttackOf(atk), G = A?.pool;
  if (!G || !Number.isFinite(atk.at)) return [];
  return (atk.tg ?? []).map((p) => ({ x: p[0], z: p[1], r: G.r, from: atk.at, until: atk.at + G.ms, pct: G.pct, base: G.base, el: el ?? 'fire' }));
}
/** The telegraph's clock: the wind-up's share at `now` (0 at the word, 1 at the landing - the phase's and the enrage's
 *  wind-up), whether it is landing, whether it is over, and whether a cast bar reads it (the drink's, the buster's). */
export function rbTelegraphAt(atk, phase, now, enr = 0) {
  const A = rbAttackOf(atk);
  if (!A || !Number.isFinite(atk.at)) return null;
  const w = rbWindupOf(A, phase, enr), span = Math.max(A.active, 1);
  const t = w > 0 ? Math.max(0, Math.min(1, (now - (atk.at - w)) / w)) : 1;
  return { t, landing: now >= atk.at && now < atk.at + span, over: now >= atk.at + span, key: A.key, since: now - atk.at, bar: A === RB_ATTACKS.drink || A === RB_ATTACKS.buster };
}
