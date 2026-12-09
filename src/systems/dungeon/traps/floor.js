// Dungeon Traps 1.2.1 (GoatBoy-11) - DungeonTrapsMod's floor and wall probes: the plate's floor under a marker
// (FloorAt), a wall to shoot from (FindWall), an object's footprint as clear points (AddFootprint), the block's
// water line (UnderWater) and a loot pile's floor (LootFloor). Metres; the probe answers for Unity's Physics.
import { add, dot, scale, sub, DOWN, UP } from './vec.js';

export const PLATE_SIZE = 1.6;
export const SHOT_HEIGHT = 1.1;
export const GLOBAL_SCALE = 0.0078125;   // MeshReader.GlobalScale: a classic unit is 1/128 m

/**
 * The floor under a marker, if a whole plate fits there: level (normal.y >= 0.95), the same height under every
 * corner (within 0.1 m), nothing of the dungeon in the box above it (0.95 +/- 0.85 m) and 1.9 m of head room.
 * Returns { point, normal, material } or null.
 */
export function floorAt(marker, probe) {
  const hit = probe.ray(add(marker, [0, 0.5, 0]), DOWN, 6);
  if (!hit || hit.normal[1] < 0.95) return null;
  const f = hit.point;
  const middle = add(f, [0, 0.5, 0]);
  const r = PLATE_SIZE / 2;
  for (const c of [[r, 0, r], [r, 0, -r], [-r, 0, r], [-r, 0, -r]]) {
    const under = probe.ray(add(middle, c), DOWN, 1);
    if (!under || Math.abs(under.point[1] - f[1]) > 0.1) return null;
  }
  if (probe.checkBox(add(f, [0, 0.95, 0]), [r, 0.85, r])) return null;
  if (probe.ray(add(f, [0, 0.1, 0]), UP, 1.9)) return null;
  return { point: f, normal: hit.normal, material: hit.material ?? null };
}

/**
 * A wall minDistance-maxDistance away at this height, square to one of the dungeon's axes (dot > 0.8), not a
 * door; of those that qualify one is drawn by the dungeon's stream. { wallPoint, direction (from the wall across
 * the plate) } or null.
 */
export function findWall(floor, frame, rng, probe, minDistance = 2.5, maxDistance = 9, height = SHOT_HEIGHT) {
  const origin = add(floor, [0, height, 0]);
  const dirs = [frame.forward, frame.right, scale(frame.forward, -1), scale(frame.right, -1)];
  const ok = [], points = [];
  for (let i = 0; i < 4; i++) {
    const h = probe.ray(origin, dirs[i], maxDistance);
    if (h && h.distance >= minDistance && dot(h.normal, scale(dirs[i], -1)) > 0.8 && h.door == null) { ok.push(i); points[i] = h.point; }
  }
  if (ok.length === 0) return null;
  const k = ok[rng.next(ok.length)];
  return { wallPoint: points[k], direction: scale(dirs[k], -1) };
}

/** Middle and four corners of an object's bounds at its middle height (its centre alone when it has none). */
export function footprint(center, bounds) {
  if (!bounds) return [center];
  const b = bounds, cy = (b.min[1] + b.max[1]) / 2;
  return [[(b.min[0] + b.max[0]) / 2, cy, (b.min[2] + b.max[2]) / 2], [b.min[0], cy, b.min[2]], [b.min[0], cy, b.max[2]], [b.max[0], cy, b.min[2]], [b.max[0], cy, b.max[2]]];
}

/** Whether the point is under its block's water (RDBLayout keeps the level on the block's start marker; 10000 = none). */
export const underWater = (point, waterLevel) => waterLevel != null && waterLevel !== 10000 && point[1] < waterLevel * -1 * GLOBAL_SCALE + 0.1;

/** The floor under a loot pile within 3 m, else the pile's own point. */
export function lootFloor(lootPos, probe) {
  const h = probe.ray(add(lootPos, [0, 0.5, 0]), DOWN, 3);
  return h ? h.point : lootPos;
}

/** Two metres each way along both dungeon axes from a door's centre: the spots beside it (mod-built levels). */
export const doorSideSpots = (center, frame) => [frame.forward, frame.right].flatMap((axis) => [add(center, scale(axis, 2)), sub(center, scale(axis, 2))]);
