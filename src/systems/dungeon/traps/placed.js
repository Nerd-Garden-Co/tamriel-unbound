// Dungeon Traps - the hand-placed placer: a Raven Wright record (rw/placedInstances.js
// asLawRecord, `placed_by: 'rw'`, kit `dungeon-traps.<slug>`) laid as the same trap row the seed walk lays.
// The author chose the spot, so pickSites and the per-kind cap are skipped; the kind's Enabled switch and its
// own fit probe still apply, and a record that fits nothing is refused by name rather than laid half-made.
import { KIND, KIND_NAMES } from './rules.js';
import { randomOf } from './random.js';
import { kitOf } from './kits.js';
import { floorAt, findWall, lootFloor } from './floor.js';
import { bladeSwing, crusherCeiling, rockfallCeiling, logSwing } from './fits.js';
import { distanceToPath } from './runs.js';
import { roomContains, wallAxis, isSquare } from './rooms.js';
import { dist } from './vec.js';
import { FLAME_HEIGHT, FLAME_MAX_REACH, SPEAR_MIN_REACH, SPEAR_MAX_REACH } from './shooters.js';
import { hash32 } from '../../../world/spawnedDungeons.js';

export const PACK = 'dungeon-traps';
export const FLAME_MIN = 1.5, SPEAR_HEIGHT = 1.05, RUN_CLASH = 4, CHEST_CROWD = 2.5, DOOR_REACH = 3;

/** The kind a palette kit id names (`dungeon-traps.spikes` -> Spikes); null for a stranger. */
export function kindOfKit(id) {
  const slug = String(id ?? '').startsWith(`${PACK}.`) ? String(id).slice(PACK.length + 1).toLowerCase() : null;
  if (!slug) return null;
  const k = KIND_NAMES.findIndex((n) => n.toLowerCase() === slug);
  return k >= 0 ? k : null;
}

/** A record's own seed, or one off the dungeon's and the record's index so a hand-placed dungeon still replays. */
export const placedSeed = (record, mapId, index) => (Number.isInteger(record.seed) ? record.seed | 0 : hash32(mapId | 0, index) | 0);

/**
 * Every hand-placed record as a laid trap row (the shape place.js's rows have, plus `placedBy: 'rw'`, `uid`), in
 * record order; `refused` names the ones that fit nothing. `runs` and `rooms` are the seed walk's finds, which a
 * boulder or ceiling record attaches to (the run whose top or the room whose floor holds the spot).
 */
export function layPlaced(records, survey, probe, settings, { runs = [], rooms = [] } = {}) {
  const traps = [], refused = [];
  const refuse = (record, why) => refused.push({ uid: record.uid ?? null, kit: record.kit ?? null, why });
  records.forEach((record, index) => {
    if (record.placed_by !== 'rw') return refuse(record, 'not a hand-placed record');
    const kind = kindOfKit(record.kit);
    if (kind == null) return refuse(record, `no kit named ${record.kit}`);
    if (!settings.enabled[kind]) return refuse(record, `${KIND_NAMES[kind]} is switched off`);
    const at = Array.isArray(record.at) && record.at.length === 3 ? [...record.at] : null;
    if (!at) return refuse(record, 'no position');
    const seed = placedSeed(record, survey.mapId, index);
    const base = { kind, seed, at, placedBy: 'rw', uid: record.uid ?? null, material: null };
    const kit = kitOf(kind);
    if (kit.pass === 'runs') {
      const run = runs.find((r) => distanceToPath(at, r) < RUN_CLASH);
      if (!run) return refuse(record, 'no boulder corridor under the spot');
      return traps.push({ ...base, at: run.top, run });
    }
    if (kit.pass === 'rooms') {
      const room = rooms.find((r) => roomContains(r, at, -1));
      if (!room) return refuse(record, 'no closed room round the spot');
      if (kind === KIND.ClosingWalls) {
        const axis = wallAxis(room);
        if (!axis) return refuse(record, 'the room has doors on both axes');
        return traps.push({ ...base, at: room.center, room, axis });
      }
      return traps.push({ ...base, kind: isSquare(room) ? KIND.SquareCeiling : KIND.RectCeiling, at: room.center, room });
    }
    if (kit.pass === 'chests') {
      const loot = (survey.loots ?? []).find((p) => dist(p, at) < CHEST_CROWD);
      if (!loot) return refuse(record, 'no treasure pile at the spot');
      return traps.push({ ...base, at: lootFloor(loot, probe), loot });
    }
    if (kit.pass === 'doors') {
      const door = survey.doors.find((d) => dist(d.center, at) < DOOR_REACH);
      if (!door) return refuse(record, 'no door at the spot');
      return traps.push({ ...base, at: door.center, door: door.id });
    }
    const floor = floorAt(at, probe);
    if (!floor) return refuse(record, 'no room for a plate at the spot');
    const p = floor.point;
    const rng = randomOf(seed);
    const g = geometryFor(kind, p, survey.frame, rng, probe);
    if (g == null) return refuse(record, `${KIND_NAMES[kind]} does not fit at the spot`);
    traps.push({ ...base, at: p, material: floor.material ?? null, ...g });
  });
  return { traps, refused };
}

/** The kind's own fit probe at a plate floor, as place.js asks it for a seeded site; null when it fails. */
export function geometryFor(kind, p, frame, rng, probe) {
  const fit = kitOf(kind).fit;
  switch (fit) {
    case 'plate': return {};
    case 'shoot': { const s = findWall(p, frame, rng, probe); return s ? { wallPoint: s.wallPoint, direction: s.direction } : null; }
    case 'swing': { const s = bladeSwing(p, frame, probe); return s ? { pivot: s.pivot, direction: s.direction, amplitude: s.amplitude } : null; }
    case 'crush': { const c = crusherCeiling(p, probe); return c != null ? { ceilingY: c } : null; }
    case 'rockfall': case 'net': { const c = rockfallCeiling(p, probe); return c != null ? { ceilingY: c } : null; }
    case 'log': { const l = logSwing(p, frame, probe); return l ? { pivot: l.pivot, direction: l.direction, arm: l.arm, length: l.length } : null; }
    case 'flame': { const f = findWall(p, frame, rng, probe, FLAME_MIN, FLAME_MAX_REACH, FLAME_HEIGHT); return f ? { wallPoint: f.wallPoint, direction: f.direction } : null; }
    case 'spear': { const s = findWall(p, frame, rng, probe, SPEAR_MIN_REACH, SPEAR_MAX_REACH, SPEAR_HEIGHT); return s ? { wallPoint: s.wallPoint, direction: s.direction } : null; }
    default: return null;
  }
}
