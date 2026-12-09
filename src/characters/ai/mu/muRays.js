// Monster University 1.0.0 - the two raycasts EnemySensesEnhancement owns, over the port's collider: GetTargetBackground
// (the point behind the target, for the contrast test) and CanSeePlayerLight (whether the player's own light is in the
// foe's line of sight). sensesHook.js gives each ray its ends (backgroundRay, playerLightReach); this file casts them.
// The port's collider holds static geometry in buckets and no body, so "the ray hit the player's controller" is the
// ray meeting the player's capsule before any face - a pure law, pinned, over the collider's one distance.
import { backgroundPoint } from './sensesHook.js';

/** GetTargetBackground's cast: the ray past the target, every bucket but `skip`'s; the point a hundredth back, zero on a miss. [IL_427f-IL_42b3] */
export function backgroundHit(collider, ray, { skip = null } = {}) {
  if (!collider?.raycastHit) return backgroundPoint(null, ray.dir);
  const h = collider.raycastHit(ray.origin, ray.dir, Infinity, skip ? { skip } : null);
  const d = h?.dist;
  if (!Number.isFinite(d)) return backgroundPoint(null, ray.dir);
  return backgroundPoint([ray.origin[0] + ray.dir[0] * d, ray.origin[1] + ray.dir[1] * d, ray.origin[2] + ray.dir[2] * d], ray.dir);
}

const EPS = 1e-9;
/**
 * The distance along the unit ray to a vertical capsule standing on `feet` (`height` tall, `radius` round) - the
 * cylinder about its axis between the two cap centres, then the caps; 0 from inside; null when the ray misses.
 */
export function rayCapsuleDistance(origin, dir, feet, height, radius) {
  const r = radius;
  const half = Math.min(r, height / 2);
  const ay = feet[1] + half, by = feet[1] + height - half;
  const ox = origin[0] - feet[0], oz = origin[2] - feet[2];
  const inside = (x, y, z) => {
    const cy = Math.min(Math.max(y, ay), by);
    return x * x + (y - cy) * (y - cy) + z * z <= r * r + EPS;
  };
  if (inside(ox, origin[1], oz)) return 0;
  let best = null;
  const take = (t) => { if (t >= 0 && (best === null || t < best)) best = t; };
  const a = dir[0] * dir[0] + dir[2] * dir[2];
  if (a > EPS) {
    const b = 2 * (ox * dir[0] + oz * dir[2]);
    const c = ox * ox + oz * oz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const s = Math.sqrt(disc);
      for (const t of [(-b - s) / (2 * a), (-b + s) / (2 * a)]) {
        const y = origin[1] + dir[1] * t;
        if (t >= 0 && y >= ay - EPS && y <= by + EPS) take(t);
      }
    }
  }
  for (const cy of [ay, by]) {
    const oy = origin[1] - cy;
    const b = 2 * (ox * dir[0] + oy * dir[1] + oz * dir[2]);
    const c = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) continue;
    const s = Math.sqrt(disc);
    take((-b - s) / 2);
    take((-b + s) / 2);
  }
  return best;
}

/** Physics.Raycast(ray, out hit, reach) && hit.collider == PlayerController: the capsule inside the reach and before any face. [IL_43bd-IL_43f9] */
export function playerLightSeen({ capsuleDist, wallDist, reach }) {
  if (capsuleDist == null || !(reach > 0) || capsuleDist > reach) return false;
  return !(Number.isFinite(wallDist) && wallDist < capsuleDist);
}

/** CanSeePlayerLight's cast: from the foe's transform toward the player's, out to the reach (sensesHook playerLightReach). [IL_4398-IL_43f9] */
export function seesPlayerLight(collider, from, playerCentre, reach, capsule) {
  if (reach == null) return false;
  const d = [playerCentre[0] - from[0], playerCentre[1] - from[1], playerCentre[2] - from[2]];
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  const dir = [d[0] / l, d[1] / l, d[2] / l];
  const capsuleDist = rayCapsuleDistance(from, dir, capsule.feet, capsule.height, capsule.radius);
  const wallDist = capsuleDist != null && collider?.raycast ? collider.raycast(from, dir, Math.min(reach, capsuleDist)) : Infinity;
  return playerLightSeen({ capsuleDist, wallDist, reach });
}
