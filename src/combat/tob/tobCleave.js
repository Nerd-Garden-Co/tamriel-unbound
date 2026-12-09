// @ts-check
// M2-3: Tome of Battle's HIT DETECTION - DoCleave (il rva=9430) and the ApplyCleaveInterval coroutine
// (<ApplyCleaveInterval>d__333::MoveNext rva=eda0): a box swept in front of the eye in the swing's own shape, every body
// in it taken in the order of its distance from the swing's near point, each one struck while the cleave value lasts, the
// struck body's weight taken off it. Pure: the host hands in the eye, the look frame and the bodies it overlaps.
import { T } from './tobTunables.js';
import { roundHalfEven as rnd } from '../weapon/weaponWidgetMotion.js';   // Mathf.RoundToInt rounds half to even
import { WS, weaponReach, weaponCleave, offHandWeaponReach, offHandWeaponCleave } from './tobReach.js';

const v = (x, y, z) => [x, y, z];
const add = (a, b) => v(a[0] + b[0], a[1] + b[1], a[2] + b[2]);
const sub = (a, b) => v(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mul = (a, k) => v(a[0] * k, a[1] * k, a[2] * k);
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a); return l > 0 ? mul(a, 1 / l) : v(0, 0, 0); };
const dist = (a, b) => len(sub(a, b));

/** DoCleave's box and its yaw about the look: a thrust (StrikeUp) is a narrow bar the reach long (x1.25) with half the
 *  cleave; a swing is the reach wide twice, the collider depth deep, the reach long, rolled 90 / 45 / -45 degrees for
 *  a down / down-left / down-right strike. `origin` = the eye + forward x the body's radius; the box centre sits
 *  half its length ahead. */
export function cleaveBox(state, reach0, cleave0, { colliderDepth, bodyRadius, eye, forward }) {
  let reach = reach0, cleave = cleave0;
  let size = v(reach0 * 2, colliderDepth, reach0);
  if (state === WS.StrikeUp) { reach *= 1.25; cleave = rnd(cleave0 * 0.5); size = v(colliderDepth, colliderDepth, reach); }
  const length = size[2];
  const origin = add(eye, mul(forward, bodyRadius));
  const centre = add(origin, mul(forward, length * 0.5));
  const roll = state === WS.StrikeDown ? 90 : state === WS.StrikeDownLeft ? 45 : state === WS.StrikeDownRight ? -45 : 0;
  return { reach, cleave, size, halfExtents: mul(size, 0.5), origin, centre, length, rollDeg: roll };
}

/** The starting cleave value: the weapon's, scaled by the striker's Strength over 100, less the FIRST target's weight
 *  (the body the vanilla swing landed on, its weight x TargetWeightMultiplier) when that blow dealt damage. */
export function startingCleave(cleave, liveStrength, firstTarget, tun = null) {
  const w = firstTarget && firstTarget.damage > 0 ? rnd((firstTarget.weight ?? 0) * T(tun, 'tob.hitDetection.targetWeightMultiplier')) : 0;
  return rnd(cleave * (liveStrength / 100)) - w;
}

/** Which bodies the box took: a body with an entity, hostile or not under Safeguard's rule (team 1 - the player's -
 *  never; a static NPC never; a mobile foe only while hostile), and under RadialDistance within the reach of the
 *  origin by its collider's closest point. `body` = { closest: [x,y,z] (its collider's point nearest the origin),
 *  team, npc, hostile }. */
export function takesBody(body, origin, reach, tun = null) {
  if (!body) return false;
  if (T(tun, 'tob.hitDetection.safeguard') > 0) {
    if (body.team === 1) return false;
    if (body.npc) return false;
    if (body.mobile && !body.hostile) return false;
  }
  if (T(tun, 'tob.hitDetection.radialDistance') > 0 && dist(origin, body.closest ?? origin) > reach) return false;
  return true;
}

/** SortByDistanceToPoint's point: the swing's near corner - up for a down strike, right for a left strike (the blade
 *  starts on the right), ahead and up-right for a down-left, left for a right strike, up-left for a down-right. */
export function sortPoint(state, box, { forward, right, up, bodyRadius }) {
  const w = box.size[0] * 0.5;
  let p = box.origin;
  if (state === WS.StrikeDown) p = add(p, mul(up, w));
  if (state === WS.StrikeLeft) p = add(p, mul(right, w));
  if (state === WS.StrikeDownLeft) p = add(p, add(mul(forward, bodyRadius), mul(norm(add(right, up)), w)));
  if (state === WS.StrikeRight) p = sub(p, mul(right, w));
  if (state === WS.StrikeDownRight) p = add(p, mul(norm(add(mul(right, -1), up)), w));
  return p;
}
export const sortByDistanceTo = (bodies, point) => [...bodies].sort((a, b) => dist(a.pos, point) - dist(b.pos, point));

/**
 * ApplyCleaveInterval, as a pure walk over the sorted bodies: the cleave value spent on each foe's weight until it is
 * under 1, each foe struck once (under RequireLineOfSight only with a clear line from the origin to its centre within
 * reach), an NPC struck under Safeguard off, a strike every `interval` seconds, the skills tallied at the end (every
 * struck foe under PerTargetSkillGain, else once). `strike(body)` is the host's WeaponDamage: it answers true when the
 * blow landed. Returns the rows in the order they happen.
 */
export function applyCleave(sorted, /** @type {{ cleaveValue: number, reach: number, strikingWeapon?: any, interval: number, abort?: () => boolean, los?: (body: any, reach: number) => boolean, strike: (body: any) => any }} */ { cleaveValue, reach, strikingWeapon, interval, abort = () => false, los = () => true, strike }, tun = null) {
  const rows = [];
  let cleaves = 0, hits = 0, value = cleaveValue;
  const requireLos = T(tun, 'tob.hitDetection.requireLineOfSight') > 0;
  const safeguard = T(tun, 'tob.hitDetection.safeguard') > 0;
  const wm = T(tun, 'tob.hitDetection.targetWeightMultiplier');
  for (const body of sorted) {
    if (abort()) { rows.push({ kind: 'abort' }); break; }
    if (value < 1) { rows.push({ kind: 'depleted' }); break; }
    if (body.npc) {
      if (!safeguard) { strike(body); rows.push({ kind: 'npc', body, pain: true }); }
    } else {
      if (requireLos && !los(body, reach)) continue;
      cleaves += 1;
      const landed = !!strike(body);
      let spent = 0;
      if (landed) { hits += 1; if (body.enemy) { spent = rnd((body.weight ?? 0) * wm); value -= spent; } }
      rows.push({ kind: 'foe', body, landed, spent, valueAfter: value });
    }
    rows.push({ kind: 'wait', seconds: interval });
  }
  const tally = cleaves > 0 ? (T(tun, 'tob.hitDetection.perTargetSkillGain') > 0 ? cleaves : 1) : 0;
  return { rows, cleaves, hits, value, tally, skill: strikingWeapon ? 'weapon' : 'handToHand' };
}

/** The interval between two struck bodies: a classic tick (1/16 s) x CleaveInterval. */
export const cleaveIntervalSeconds = (tun = null) => 0.0625 * T(tun, 'tob.hitDetection.cleaveInterval');

/** The whole DoCleave for one swing, main hand or off: the box, the candidates, the order, the walk. `scene` =
 *  { eye, forward, right, up, bodyRadius, liveStrength, bodies: [{ pos, closest, weight, enemy, npc, mobile, hostile, team }],
 *  firstTarget, overrides }. */
export function doCleave(weapon, offHand, scene, acts, tun = null) {
  const reach0 = offHand ? offHandWeaponReach(weapon, scene.overrides, tun) : weaponReach(weapon, scene.overrides, tun);
  const cleave0 = offHand ? offHandWeaponCleave(weapon, scene.overrides, tun) : weaponCleave(weapon, scene.overrides, tun);
  const box = cleaveBox(weapon.state, reach0, cleave0, { colliderDepth: T(tun, 'tob.hitDetection.colliderDepth'), bodyRadius: scene.bodyRadius, eye: scene.eye, forward: scene.forward });
  const value = startingCleave(box.cleave, scene.liveStrength, scene.firstTarget, tun);
  const taken = (scene.bodies ?? []).filter((b) => takesBody(b, box.origin, box.length, tun));
  if (!taken.length) return { box, value, sorted: [], walk: null, env: true };
  const sorted = sortByDistanceTo(taken, sortPoint(weapon.state, box, scene));
  const walk = applyCleave(sorted, { cleaveValue: value, reach: box.reach, strikingWeapon: weapon.templateIndex != null, interval: cleaveIntervalSeconds(tun), ...acts }, tun);
  return { box, value, sorted, walk, env: false };
}
