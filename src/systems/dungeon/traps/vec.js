// Dungeon Traps (GoatBoy-11) - the Vector3 arithmetic the mod's geometry leans on, over [x, y, z] arrays, and
// BladeTrap.Pose: Unity's LookRotation(cross(direction, up), up) * Euler(0, 0, angle) as a frame.
export const UP = Object.freeze([0, 1, 0]);
export const DOWN = Object.freeze([0, -1, 0]);
export const ZERO = Object.freeze([0, 0, 0]);
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b) => len(sub(a, b));
export const norm = (a) => { const l = len(a); return l > 0 ? scale(a, 1 / l) : [0, 0, 0]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const deg2rad = Math.PI / 180;
export const rad2deg = 180 / Math.PI;
/** Mathf.MoveTowards. */
export const moveTowards = (from, to, step) => (Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step);
/** The horizontal distance Vector2(dx, dz).magnitude. */
export const flatDist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Mathf.Sign: 1 for zero, as Unity has it. */
export const sign = (v) => (v >= 0 ? 1 : -1);

/** A frame { right, up, forward }: a local point to the world. */
export const toWorld = (f, origin, local) => add(origin, add(add(scale(f.right, local[0]), scale(f.up, local[1])), scale(f.forward, local[2])));
/** The world point in the frame (the inverse of toWorld). */
export const toLocal = (f, origin, world) => { const d = sub(world, origin); return [dot(d, f.right), dot(d, f.up), dot(d, f.forward)]; };

/**
 * BladeTrap.Pose(direction, angle): the swinging part's frame - local x along the swing direction, local z the
 * swing axis, local y up at angle 0; a positive angle turns the hanging arm toward +x (Euler about local z).
 */
export function pose(direction, angleDeg) {
  const d = norm([direction[0], 0, direction[2]]);
  const forward = norm(cross(d, UP));
  const right = cross(UP, forward);
  const c = Math.cos(angleDeg * deg2rad), s = Math.sin(angleDeg * deg2rad);
  return { right: add(scale(right, c), scale(UP, s)), up: add(scale(right, -s), scale(UP, c)), forward };
}

/** Quaternion.LookRotation(direction) as a frame: forward = direction, up the world's. */
export function lookFrame(direction) {
  const forward = norm(direction);
  const right = norm(cross(UP, forward));
  return { right, up: cross(forward, right), forward };
}

/** The world-axis frame. */
export const IDENTITY = Object.freeze({ right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1] });

/** The bounds (min, max) of a box of half extents in a frame, as the probe tests overlaps. */
export function boxBounds(center, half, frame = IDENTITY) {
  const ex = [0, 1, 2].map((k) => Math.abs(frame.right[k]) * half[0] + Math.abs(frame.up[k]) * half[1] + Math.abs(frame.forward[k]) * half[2]);
  return { min: sub(center, ex), max: add(center, ex) };
}

/** Bounds.Encapsulate over points: the box round them all. */
export function boundsOf(points) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
  return { min, max };
}
export const boundsCenter = (b) => scale(add(b.min, b.max), 0.5);
export const boundsSize = (b) => sub(b.max, b.min);
export const boundsContains = (b, p) => p[0] >= b.min[0] && p[0] <= b.max[0] && p[1] >= b.min[1] && p[1] <= b.max[1] && p[2] >= b.min[2] && p[2] <= b.max[2];
export const boundsExpand = (b, amount) => ({ min: sub(b.min, [amount / 2, amount / 2, amount / 2]), max: add(b.max, [amount / 2, amount / 2, amount / 2]) });
/** Bounds.ClosestPoint. */
export const boundsClosest = (b, p) => [clamp(p[0], b.min[0], b.max[0]), clamp(p[1], b.min[1], b.max[1]), clamp(p[2], b.min[2], b.max[2])];
/** Bounds.IntersectRay: the distance along the ray to the box, or null. */
export function boundsIntersectRay(b, origin, dir) {
  let t0 = 0, t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(dir[k]) < 1e-9) { if (origin[k] < b.min[k] || origin[k] > b.max[k]) return null; continue; }
    let a = (b.min[k] - origin[k]) / dir[k], c = (b.max[k] - origin[k]) / dir[k];
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c);
    if (t0 > t1) return null;
  }
  return t0;
}
/** Trap.BoxAlong: a wire's bounds - its middle, its length along dir, its thickness. */
export function boxAlong(middle, dir, length, thickness) {
  const d = norm(dir);
  const t = thickness / 2;
  return boundsOf([sub(middle, [t, t, t]), add(middle, [t, t, t]), add(middle, scale(d, length / 2)), sub(middle, scale(d, length / 2))]);
}
