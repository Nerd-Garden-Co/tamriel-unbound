// Tempered Interiors 0.81 - Filth.cs off the IL: the rooms found through the swing doors, and what a poor residence
// (quality 6 or under; a tavern or House1-4) gets in each - food bits, stains, droppings, rats and, in a small
// one-door closet, a skeleton.
import { UP, DOWN, add, angleDeg, cross, findCeiling, findGround, hashValue, len, norm, randF, randI, scale, sub } from './utility.js';
import { TEX, modTexture } from './textures.js';
import { ratSpec } from './rats.js';

/** Filth::residenceTypes [IL_2f0d]: Tavern, House1, House2, House3, House4. */
export const RESIDENCE_TYPES = Object.freeze([15, 17, 18, 19, 20]);
export const isResidence = (buildingType) => RESIDENCE_TYPES.includes(buildingType);
/** Filth::Add's gate [IL_25ba]: quality 6 or under. */
export const FILTH_MAX_QUALITY = 6;

/**
 * Filth::AddStain [IL_260c]: a static quad 0.4-0.8 a side facing `normal`; on a floor (normal within a degree of up)
 * it is laid on the ground found half a unit along the normal; a hundredth off the surface; turned 0-359 about it.
 */
export function addStain(pos, normal, rng, probe) {
  const size = [randF(rng, 0.4, 0.8), randF(rng, 0.4, 0.8)];
  let at = [...pos];
  if (angleDeg(normal, UP) < 1) at = findGround(add(at, scale(normal, 0.5)), probe);
  at = add(at, scale(normal, 0.01));
  const rot = randF(rng, 0, 359);
  return { kind: 'stain', texture: modTexture(TEX.Stain), size, forward: [...normal], at, rot };
}

/**
 * Filth::GetBounds(pos, dir) [IL_2e24]: from 0.45 past the door, 0.2 under the ceiling, the run of the room along
 * `dir`, then across it (cross(dir, up)) from the midpoint of that run: size (run, 2, breadth), centre in the middle.
 * An empty bounds (size 0) where any ray finds nothing.
 */
export function getBounds(pos, dir, probe) {
  const none = { center: [0, 0, 0], size: [0, 0, 0] };
  let p = add(pos, scale(dir, 0.45));
  p = add(findCeiling(p, probe), scale(DOWN, 0.2));
  const run = probe.ray(p, dir, 100);
  if (run == null) return none;
  const mid = add(p, scale(dir, run / 2));
  const side = norm(cross(dir, UP));
  const d2 = probe.ray(mid, side, 100);
  if (d2 == null) return none;
  const hit = add(mid, scale(side, d2));
  const breadth = probe.ray(hit, scale(side, -1), 100);
  if (breadth == null) return none;
  return { center: sub(hit, scale(side, breadth / 2)), size: [run, 2, breadth] };
}

/** Filth::FindRoom [IL_286c]: the first room whose centre is in clear sight of this one's (a ray of the distance + 0.1). */
export function findRoom(rooms, room, probe) {
  for (const r of rooms) {
    const diff = sub(r.bounds.center, room.bounds.center);
    if (probe.ray(room.bounds.center, norm(diff), len(diff) + 0.1) == null) return r;
  }
  return null;
}

/** Filth::GetRooms [IL_2754]: a room on each side of every door; a room seen again counts another door. */
export function getRooms(doors, probe) {
  const rooms = [];
  for (const d of doors) {
    for (const dir of [d.forward, scale(d.forward, -1)]) {
      const bounds = getBounds(d.pos, dir, probe);
      const room = { bounds, doorCount: 1 };
      const found = findRoom(rooms, room, probe);
      if (!(bounds.size[0] > 0)) continue;
      if (!found) rooms.push(room);
      else found.doorCount++;
    }
  }
  return rooms;
}

/**
 * Filth::DetermineItemLocation [IL_2d38]: a random level direction from the room's centre, out to a random point
 * short of the wall (0.15 off it), down to the floor, up by half a billboard's height or 0.02 for a flat decal.
 */
export function determineItemLocation(room, billboard, rng, probe) {
  const dir = norm([randF(rng, -1, 1), 0, randF(rng, -1, 1)]);
  let loc = [...room.bounds.center];
  const d = probe.ray(room.bounds.center, dir, 50);
  if (d != null) loc = add(loc, scale(dir, randF(rng, 0, d - 0.15)));
  loc = findGround(loc, probe);
  if (billboard) return add(loc, scale(UP, billboard.h * billboard.scaleY / 2));
  return add(loc, scale(UP, 0.02));
}

const area = (room) => room.bounds.size[0] * room.bounds.size[2];

/** Filth::AddBits [IL_2904]: food bits in a room of 15+ area while quality < Random(-2, 9); none over quality 8. */
export function addBits(room, quality, lowRes, rng, probe) {
  const out = [];
  if (quality > 8 || area(room) < 15) return out;
  do {
    const texture = modTexture(TEX.FoodBit, lowRes);
    const size = [randF(rng, 0.08, 0.12), randF(rng, 0.08, 0.12)];
    const at = determineItemLocation(room, { h: size[1], scaleY: 1 }, rng, probe);
    out.push({ kind: 'bit', texture, size, at });
  } while (quality < randI(rng, -2, 9));
  return out;
}
/** Filth::AddStains [IL_29f4]: floor stains while quality < Random(-4, 10). */
export function addStains(room, quality, rng, probe) {
  const out = [];
  do {
    const at = determineItemLocation(room, null, rng, probe);
    out.push(addStain(at, UP, rng, probe));
  } while (quality < randI(rng, -4, 10));
  return out;
}
/**
 * Filth::AddPoop [IL_2a38]: the 253/21 pile at 0.6 scale in a room of 70 area or less, dropped where the proprietor
 * can see it; while quality < Random(-3, 7) in a room under 10 area, Random(-5, 5) in a larger one.
 */
export function addPoop(room, quality, { sizeOf, proprietorVisible }, rng, probe) {
  const out = [];
  if (area(room) > 70) return out;
  const small = area(room) < 10;
  const h = sizeOf(253, 21).h;
  do {
    const at = determineItemLocation(room, { h, scaleY: 0.6 }, rng, probe);
    if (!proprietorVisible(at)) out.push({ kind: 'poop', archive: 253, record: 21, scale: 0.6, at });
  } while (quality < (small ? randI(rng, -3, 7) : randI(rng, -5, 5)));
  return out;
}
/** Filth::AddRats [IL_2b24]: in each room of 10+ area, a rat a tenth up off a floor spot, size 2 when Random(q-3, 10) < 0, while quality < Random(-5, 6). */
export function addRats(rooms, quality, rng, probe) {
  const out = [];
  for (const room of rooms) {
    if (area(room) < 10) continue;
    do {
      const at = add(determineItemLocation(room, null, rng, probe), scale(UP, 0.1));
      const size = randI(rng, quality - 3, 10) < 0 ? 2 : 1;
      out.push(ratSpec(size, at));
    } while (quality < randI(rng, -5, 6));
  }
  return out;
}
/** Filth::AddSkellies [IL_2bd8]: quality 4 or under; a room of 6.5 area or less, one door, at least a unit each way, every twelfth by hash. */
export function addSkellies(rooms, quality, { nameHash, sizeOf }, probe) {
  const out = [];
  if (quality > 4) return out;
  for (const room of rooms) {
    const { center, size } = room.bounds;
    if (area(room) > 6.5 || room.doorCount > 1 || size[0] < 1 || size[2] < 1) continue;
    if (hashValue(nameHash, center) % 12 !== 0) continue;
    out.push({ kind: 'skeleton', archive: 306, record: 1, at: add(findGround(center, probe), scale(UP, sizeOf(306, 1).h / 2)) });
  }
  return out;
}

/** Filth::Add [IL_25a8]: the rooms, then nothing over quality 6 or outside a residence; items per room, rats over them, skeletons. */
export function filthAdd(doors, ctx, rng, probe) {
  const rooms = getRooms(doors, probe);
  const out = { rooms, bits: [], stains: [], poop: [], rats: [], skellies: [] };
  if (ctx.quality > FILTH_MAX_QUALITY || !isResidence(ctx.buildingType)) return out;
  for (const room of rooms) {
    out.bits.push(...addBits(room, ctx.quality, ctx.lowRes, rng, probe));
    out.stains.push(...addStains(room, ctx.quality, rng, probe));
    out.poop.push(...addPoop(room, ctx.quality, ctx, rng, probe));
  }
  out.rats = addRats(rooms, ctx.quality, rng, probe);
  out.skellies = addSkellies(rooms, ctx.quality, ctx, probe);
  return out;
}
