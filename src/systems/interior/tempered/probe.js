// The physics the laws ask of the room (Physics.Raycast / SphereCast in the IL), as one small interface a host answers
// off its collider and the pins answer off a box: ray(origin, dir, max) -> distance or null; sphereClear(origin,
// radius, dir, dist) -> true when nothing is in the way.
import { norm } from './utility.js';

/** A box room: its inside faces are the floor, the ceiling and four walls. Points outside it see nothing. */
export function boxProbe({ min, max }) {
  const inside = (p) => p[0] >= min[0] && p[0] <= max[0] && p[1] >= min[1] && p[1] <= max[1] && p[2] >= min[2] && p[2] <= max[2];
  const ray = (origin, dir, maxDist) => {
    if (!inside(origin)) return null;
    const d = norm(dir);
    let best = Infinity;
    for (let k = 0; k < 3; k++) {
      if (d[k] > 1e-9) best = Math.min(best, (max[k] - origin[k]) / d[k]);
      else if (d[k] < -1e-9) best = Math.min(best, (min[k] - origin[k]) / d[k]);
    }
    if (!Number.isFinite(best) || best > maxDist) return null;
    return best;
  };
  const sphereClear = (origin, radius, dir, distance) => {
    const d = ray(origin, dir, Infinity);
    return d == null ? false : d - radius >= distance;
  };
  return { ray, sphereClear, box: { min: [...min], max: [...max] } };
}

/** Several boxes side by side (rooms through a doorway): the nearest face of whichever box holds the origin. */
export function roomsProbe(boxes) {
  const probes = boxes.map(boxProbe);
  const holding = (p) => probes.filter((b) => p[0] >= b.box.min[0] && p[0] <= b.box.max[0] && p[1] >= b.box.min[1] && p[1] <= b.box.max[1] && p[2] >= b.box.min[2] && p[2] <= b.box.max[2]);
  const ray = (origin, dir, maxDist) => {
    const hits = holding(origin).map((b) => b.ray(origin, dir, maxDist)).filter((d) => d != null);
    return hits.length ? Math.max(...hits) : null;
  };
  const sphereClear = (origin, radius, dir, distance) => { const d = ray(origin, dir, Infinity); return d == null ? false : d - radius >= distance; };
  return { ray, sphereClear };
}
