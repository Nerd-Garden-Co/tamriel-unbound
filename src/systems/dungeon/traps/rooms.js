// Dungeon Traps 1.2.1 (GoatBoy-11) - CeilingRooms.cs: an empty closed room for a descending ceiling or closing
// walls - a flat floor and ceiling, walls all round, every way out a door, its rectangle on the dungeon's axes -
// found by probing from just inside each door; and the room's own Square / Height / WallAxis / Contains.
import { add, cross, dot, scale, sub, DOWN, UP } from './vec.js';

const MIN_HALF = 1.5, MAX_HALF = 6;
const MIN_HEIGHT = 2.4, MAX_HEIGHT = 6;

/** Square rooms get the square ceiling, the others the rectangular one (same behaviour, a better fit). */
export const isSquare = (room) => Math.abs(room.halfX - room.halfZ) * 2 < 0.6;
export const roomHeight = (room) => room.ceilingY - room.center[1];
/** Quaternion.LookRotation(AxisZ, up) as a frame. */
export const roomFrame = (room) => ({ right: room.axisX, up: UP, forward: room.axisZ });

export function roomContains(room, p, margin) {
  const d = sub(p, room.center);
  return Math.abs(dot(d, room.axisX)) <= room.halfX - margin && Math.abs(dot(d, room.axisZ)) <= room.halfZ - margin && d[1] > -0.5 && d[1] < roomHeight(room);
}

/**
 * For closing walls: the axis whose two walls have no door (doors must stay reachable), the shorter if both qualify:
 * { axis, half (along it), side (across it) } or null. Doors are { id, center, bounds }.
 */
export function wallAxis(room) {
  let xFree = true, zFree = true;
  for (const d of room.doors) {
    const off = sub(d.center, room.center);
    if (Math.abs(dot(off, room.axisX)) > room.halfX - 0.8) xFree = false;
    if (Math.abs(dot(off, room.axisZ)) > room.halfZ - 0.8) zFree = false;
  }
  if (xFree && (!zFree || room.halfX <= room.halfZ)) return { axis: room.axisX, half: room.halfX, side: room.halfZ };
  if (zFree) return { axis: room.axisZ, half: room.halfZ, side: room.halfX };
  return null;
}

const distance = (from, dir, max, probe) => { const h = probe.ray(from, dir, max); return h ? h.distance : -1; };

function probeRoom(start, x, z, probe, doorOf) {
  const floor = probe.ray(start, DOWN, 3);
  if (!floor || floor.normal[1] < 0.95) return null;
  const p = add(floor.point, [0, 1.2, 0]);
  const xp = distance(p, x, 2 * MAX_HALF, probe), xn = distance(p, scale(x, -1), 2 * MAX_HALF, probe);
  const zp = distance(p, z, 2 * MAX_HALF, probe), zn = distance(p, scale(z, -1), 2 * MAX_HALF, probe);
  if (xp < 0 || xn < 0 || zp < 0 || zn < 0) return null;
  const room = { axisX: x, axisZ: z, halfX: (xp + xn) / 2, halfZ: (zp + zn) / 2, center: null, ceilingY: 0, doors: [] };
  if (room.halfX < MIN_HALF || room.halfX > MAX_HALF || room.halfZ < MIN_HALF || room.halfZ > MAX_HALF) return null;
  room.center = add(add(floor.point, scale(x, (xp - xn) / 2)), scale(z, (zp - zn) / 2));
  // Level floor and flat ceiling across the room.
  let ceiling = NaN;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const q = add(add(room.center, scale(x, i / 2 * (room.halfX - 0.4))), scale(z, j / 2 * (room.halfZ - 0.4)));
    const h = probe.ray(add(q, [0, 1, 0]), DOWN, 1.5);
    if (!h || Math.abs(h.point[1] - room.center[1]) > 0.15) return null;
    const u = probe.ray(add(q, [0, 0.5, 0]), UP, MAX_HEIGHT);
    if (!u) return null;
    if (Number.isNaN(ceiling)) ceiling = u.point[1];
    else if (Math.abs(u.point[1] - ceiling) > 0.15) return null;
  }
  room.ceilingY = ceiling;
  const height = roomHeight(room);
  if (height < MIN_HEIGHT || height > MAX_HEIGHT) return null;
  // Nothing standing in the room (pillars, furniture): the ceiling would come down through it.
  if (probe.checkBox(add(room.center, [0, height / 2, 0]), [room.halfX - 0.3, height / 2 - 0.25, room.halfZ - 0.3], roomFrame(room))) return null;
  // Walls all round; every gap must be a door.
  const normals = [x, scale(x, -1), z, scale(z, -1)];
  const reach = [room.halfX, room.halfX, room.halfZ, room.halfZ];
  const along = [room.halfZ, room.halfZ, room.halfX, room.halfX];
  for (let w = 0; w < 4; w++) {
    const tangent = cross(UP, normals[w]);
    for (let s = -along[w] + 0.3; s <= along[w] - 0.3; s += 0.5) {
      for (const h of [1, 2]) {
        const from = add(add(add(room.center, [0, h, 0]), scale(normals[w], reach[w] - 0.6)), scale(tangent, s));
        const hit = probe.ray(from, normals[w], 1.8);
        if (!hit) return null;
        if (hit.door != null) { if (!room.doors.some((d) => d.id === hit.door)) room.doors.push(doorOf(hit.door)); }
        else if (hit.distance > 0.9) return null;
      }
    }
  }
  return room.doors.length > 0 ? room : null;
}

/**
 * CeilingRooms.Find: rooms probed 1.5 m inside every live door along the four axes, no two within a metre, none
 * holding an entrance, start marker or quest marker. `survey` = { doors: [{ id, center, bounds }], excluded: [pos],
 * frame: { right, forward } }.
 */
export function findRooms(survey, probe) {
  const rooms = [];
  const x = survey.frame.right, z = survey.frame.forward;
  const doorOf = (id) => survey.doors.find((d) => d.id === id) ?? { id, center: [0, 0, 0], bounds: null };
  const doors = [...survey.doors].sort((a, b) => (a.center[0] !== b.center[0] ? a.center[0] - b.center[0] : a.center[2] - b.center[2]));
  for (const door of doors) for (const axis of [x, scale(x, -1), z, scale(z, -1)]) {
    const room = probeRoom(add(door.center, scale(axis, 1.5)), x, z, probe, doorOf);
    if (!room) continue;
    let duplicate = rooms.some((o) => dot(sub(o.center, room.center), sub(o.center, room.center)) < 1);
    for (const e of survey.excluded) if (roomContains(room, e, -0.5)) duplicate = true;
    if (!duplicate) rooms.push(room);
  }
  return rooms;
}
