// Dungeon Traps - the geometry the law asks of the dungeon (UnityEngine.Physics on DFU's Default layer: Raycast,
// CheckBox, CheckSphere, CheckCapsule, Linecast), as one interface a host answers from its collider, and the box
// world the tests and pins answer with: solids as axis-aligned boxes, a door as a box that names itself.
//
//   probe.ray(origin, dir, max) -> { distance, point, normal, door } | null     (door: the box's door id, else null)
//   probe.checkBox(center, half, frame?) -> bool    probe.checkSphere(center, r) -> bool
//   probe.checkCapsule(a, b, r) -> bool             probe.linecast(a, b) -> bool (blocked)
import { add, boxBounds, dot, norm, scale, sub } from './vec.js';

const EPS = 1e-6;

function rayBox(origin, dir, b) {
  let t0 = 0, t1 = Infinity, axis = -1, enterSign = 0;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(dir[k]) < 1e-12) { if (origin[k] < b.min[k] || origin[k] > b.max[k]) return null; continue; }
    const inv = 1 / dir[k];
    let a = (b.min[k] - origin[k]) * inv, c = (b.max[k] - origin[k]) * inv;
    let s = -1;
    if (a > c) { [a, c] = [c, a]; s = 1; }
    if (a > t0) { t0 = a; axis = k; enterSign = s; }
    t1 = Math.min(t1, c);
    if (t0 > t1) return null;
  }
  if (axis < 0) return null;   // started inside: Unity's Raycast does not hit a collider it starts in
  const normal = [0, 0, 0];
  normal[axis] = enterSign;
  return { distance: t0, normal };
}

const overlap = (a, b) => a.min[0] <= b.max[0] && a.max[0] >= b.min[0] && a.min[1] <= b.max[1] && a.max[1] >= b.min[1] && a.min[2] <= b.max[2] && a.max[2] >= b.min[2];

/**
 * A box world: `solids` = [{ min, max, door?: id, material?: name }]. Rotated boxes are tested by their world bounds
 * (a little generous, as the pins' rooms are box rooms anyway).
 */
export function boxProbe(solids) {
  const boxes = solids.map((s) => ({ min: [...s.min], max: [...s.max], door: s.door ?? null, material: s.material ?? null }));
  const ray = (origin, direction, max = Infinity) => {
    const dir = norm(direction);
    let best = null;
    for (const b of boxes) {
      const h = rayBox(origin, dir, b);
      if (!h || h.distance > max + EPS || h.distance < EPS) continue;
      if (!best || h.distance < best.distance) best = { distance: h.distance, normal: h.normal, point: add(origin, scale(dir, h.distance)), door: b.door, material: b.material };
    }
    return best;
  };
  const checkBox = (center, half, frame = null) => { const bb = boxBounds(center, half, frame ?? undefined); return boxes.some((b) => overlap(b, bb)); };
  const checkSphere = (center, r) => boxes.some((b) => { let d2 = 0; for (let k = 0; k < 3; k++) { const v = center[k] < b.min[k] ? b.min[k] - center[k] : center[k] > b.max[k] ? center[k] - b.max[k] : 0; d2 += v * v; } return d2 < r * r; });
  const checkCapsule = (a, b, r) => {
    const lo = [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r], hi = [Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r];
    return boxes.some((x) => overlap(x, { min: lo, max: hi }));
  };
  const linecast = (a, b) => { const d = sub(b, a); const h = ray(a, d, Math.hypot(...d)); return !!h; };
  return { ray, checkBox, checkSphere, checkCapsule, linecast, boxes, dot };
}

/** A walled box room [min, max] with its six slabs (thickness t), the doors as named gaps filled by door boxes. */
export function roomSolids(min, max, { t = 0.5, doors = [], material = 'floor' } = {}) {
  const s = [
    { min: [min[0] - t, min[1] - t, min[2] - t], max: [max[0] + t, min[1], max[2] + t], material },
    { min: [min[0] - t, max[1], min[2] - t], max: [max[0] + t, max[1] + t, max[2] + t], material: 'ceiling' },
  ];
  const walls = [
    { min: [min[0] - t, min[1], min[2] - t], max: [min[0], max[1], max[2] + t], axis: 0, side: -1 },
    { min: [max[0], min[1], min[2] - t], max: [max[0] + t, max[1], max[2] + t], axis: 0, side: 1 },
    { min: [min[0] - t, min[1], min[2] - t], max: [max[0] + t, max[1], min[2]], axis: 2, side: -1 },
    { min: [min[0] - t, min[1], max[2]], max: [max[0] + t, max[1], max[2] + t], axis: 2, side: 1 },
  ];
  for (const w of walls) {
    const gaps = doors.filter((d) => d.axis === w.axis && d.side === w.side);
    if (!gaps.length) { s.push({ min: w.min, max: w.max, material: 'wall' }); continue; }
    // Split the wall round each doorway along its run and stand the door box in the gap.
    const run = w.axis === 0 ? 2 : 0;
    const cuts = gaps.map((g) => [g.at - g.width / 2, g.at + g.width / 2]).sort((a, b) => a[0] - b[0]);
    let from = w.min[run];
    for (const [a, b] of cuts) {
      if (a > from) { const lo = [...w.min], hi = [...w.max]; lo[run] = from; hi[run] = a; s.push({ min: lo, max: hi, material: 'wall' }); }
      const g = gaps.find((x) => x.at - x.width / 2 === a);
      const lo = [...w.min], hi = [...w.max];
      lo[run] = a; hi[run] = b; hi[1] = Math.min(w.max[1], w.min[1] + (g.height ?? 2.2));
      s.push({ min: lo, max: hi, door: g.id, material: 'door' });
      from = b;
    }
    if (from < w.max[run]) { const lo = [...w.min], hi = [...w.max]; lo[run] = from; s.push({ min: lo, max: hi, material: 'wall' }); }
  }
  return s;
}
