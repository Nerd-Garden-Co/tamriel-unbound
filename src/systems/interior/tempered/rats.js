// Tempered Interiors 0.81 - Rats.cs and RatLogic off the IL: the small passive rat a poor room keeps (its size, scale
// and stats), its wandering between the room's filth, and where its corpse lies. the design notes "Rats".
import { DOWN, add, angleDeg, dice100, dist, norm, randF, scale, sub } from './utility.js';

export const RAT_OBJECT_NAME = 'Tempered Interiors Rat Vermin';
export const RAT_SPEED = 2.5;
export const RAT_YAW_WITHIN_DEG = 5.625;
export const RAT_TURN_RAD = 0.3490658402442932;
export const RAT_RETHINK_S = 6;

/** Rats::CreateRat [IL_2f9c]: MobileTypes.Rat, passive, size 1-3 - damage 1..size, health size..2*size, weight 1, a fifth scale a size. */
export function ratStats(size) {
  const s = Math.max(1, Math.min(3, size));
  return { size: s, minDamage: 1, maxDamage: s, weight: 1, minHealth: s, maxHealth: s * 2, scale: 0.2 * s, controllerHeight: 0.65 * s, pitchAdd: (5 - s) / 4, volumeDiv: 5, mobile: 0, reaction: 'passive' };
}
export const ratSpec = (size, at) => ({ kind: 'rat', name: RAT_OBJECT_NAME, at, ...ratStats(size) });

/** Rats::EnemyDeath_OnDeathHandler [IL_30c8]: the corpse pile scaled as the rat was, lifted radius*scale off the floor. */
export const ratCorpseAt = (ground, radius, ratScale) => ({ scale: ratScale, at: add(ground, [0, radius * ratScale, 0]) });

/** Vector3.RotateTowards(from, to, maxRadians, 0). */
export function rotateTowards(from, to, maxRad) {
  const a = angleDeg(from, to) * Math.PI / 180;
  const l = Math.hypot(from[0], from[1], from[2]);
  if (!(a > 1e-9)) return [...from];
  if (a <= maxRad) return scale(norm(to), l);
  const t = maxRad / a;
  const f = norm(from), g = norm(to);
  const s = Math.sin(a);
  const w0 = Math.sin((1 - t) * a) / s, w1 = Math.sin(t * a) / s;
  return scale(norm([f[0] * w0 + g[0] * w1, f[1] * w0 + g[1] * w1, f[2] * w0 + g[2] * w1]), l);
}
/** EnemySenses.TargetIsWithinYawAngle: the level angle from the facing to the target under the threshold. */
export function withinYaw(forward, pos, target, deg) {
  const d = sub(target, pos);
  return angleDeg([forward[0], 0, forward[2]], [d[0], 0, d[2]]) < deg;
}

/** RatLogic::CanReach [IL_3434]: level with it, floor under it, and a sphere of the rat's radius rolls there unblocked. */
export function canReach(rat, p, d, probe) {
  const r = rat.radius;
  if (Math.abs(rat.pos[1] - p[1]) > r + 0.05) return false;
  if (probe.ray([p[0], rat.pos[1], p[2]], DOWN, r + 0.05) == null) return false;
  return probe.sphereClear(rat.pos, r + 0.03, norm(sub(p, rat.pos)), d);
}

/** RatLogic::ChooseDestination [IL_3310]: a point of interest 0.3-6 away at 13%, else a spot within 2 either way. */
export function chooseDestination(rat, time, pois, rng, probe) {
  rat.lastChoiceTime = time;
  for (const poi of pois) {
    const d = dist(rat.pos, poi);
    if (!(d > 0.3 && d < 6)) continue;
    if (!dice100(rng, 13)) continue;
    if (!canReach(rat, poi, d, probe)) continue;
    rat.destination = [...poi];
    return;
  }
  const x = rat.pos[0] + randF(rng, -2, 2);
  const z = rat.pos[2] + randF(rng, -2, 2);
  const p = [x, rat.pos[1], z];
  const d = dist(rat.pos, p);
  if (d > 0.3 && canReach(rat, p, d, probe)) rat.destination = p;
}

/** RatLogic::Move [IL_3210]: arrive within radius + 0.03 and pause 0-4 s; else turn up to 20 degrees a frame and walk at 2.5; rethink after 6 s. */
export function moveRat(rat, time, dt, rng) {
  if (dist(rat.pos, rat.destination) <= rat.radius + 0.03) {
    rat.destination = null;
    rat.pawsTime = time + randF(rng, 0, 4);
    return;
  }
  const dir = norm(sub(rat.destination, rat.pos));
  if (!withinYaw(rat.forward, rat.pos, rat.destination, RAT_YAW_WITHIN_DEG)) rat.forward = rotateTowards(rat.forward, dir, RAT_TURN_RAD);
  rat.pos = add(rat.pos, scale(dir, RAT_SPEED * dt));
  if (time > rat.lastChoiceTime + RAT_RETHINK_S) rat.destination = null;
}

/** RatLogic::Update [IL_31b4]: nothing paused; a hostile rat forgets its errand; a pawsing rat waits; else choose or move. */
export function ratStep(rat, { time, dt, paused = false, hostile = false, pois = [] }, rng, probe) {
  if (paused) return rat;
  if (hostile) { rat.destination = null; return rat; }
  if (time < rat.pawsTime) return rat;
  if (!rat.destination) chooseDestination(rat, time, pois, rng, probe);
  else moveRat(rat, time, dt, rng);
  return rat;
}
export const newRat = (pos, radius, forward = [0, 0, 1]) => ({ pos: [...pos], forward: [...forward], radius, destination: null, pawsTime: 0, lastChoiceTime: 0 });
