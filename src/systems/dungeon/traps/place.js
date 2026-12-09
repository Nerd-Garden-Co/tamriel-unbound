// Dungeon Traps 1.2.1 (GoatBoy-11) - DungeonTrapsMod.PlaceTraps and its four other passes (PlaceBoulders,
// PlaceCeilings, PlaceChests, PlaceDoors) without Unity: a survey of the dungeon in, the laid traps out, the same
// list every visit. The host gathers the survey off the scene and draws what this returns; the pins replay it over
// a box world.
import { KIND, SAFE_RADIUS, pickSites, tryChooseKind, near } from './rules.js';
import { randomOf } from './random.js';
import { SITE_KINDS, kitOf } from './kits.js';
import { floorAt, footprint, findWall, lootFloor, underWater, doorSideSpots } from './floor.js';
import { bladeSwing, crusherCeiling, rockfallCeiling, logSwing } from './fits.js';
import { findRuns, distanceToPath } from './runs.js';
import { findRooms, isSquare, roomContains, wallAxis } from './rooms.js';
import { KIND_SECTIONS } from './settings.js';
import { add, dist, scale } from './vec.js';
import { FLAME_HEIGHT, FLAME_MAX_REACH, SPEAR_MIN_REACH, SPEAR_MAX_REACH } from './shooters.js';
import { layPlaced } from './placed.js';

// The three wall probes PlaceTraps makes (DungeonTrapsMod:504-509): arrows and darts take FindWall's own
// defaults; the jet and the spear wall take the reaches their own kinds declare, so those come from shooters.js
// rather than being written twice. Only the two numbers PlaceTraps itself supplies are literals here.
export const FLAME_MIN = 1.5, SPEAR_HEIGHT = 1.05;
export { FLAME_HEIGHT, FLAME_MAX_REACH as FLAME_MAX, SPEAR_MIN_REACH as SPEAR_MIN, SPEAR_MAX_REACH as SPEAR_MAX } from './shooters.js';
/** A raised crusher, blade or log would stop a boulder: NearPath / InRoom. */
export const NEAR_PATH = 2.5;
/** Two boulder runs this close share a corridor. */
export const RUN_CLASH = 4;
/** No chest within this of another trap. */
export const CHEST_CROWD = 2.5;

const inRoom = (p, rooms) => rooms.some((r) => roomContains(r, p, -1));
const nearPath = (p, runs) => runs.some((r) => distanceToPath(p, r) < NEAR_PATH);
const byXZ = (a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[2] - b[2]);
const shuffleTail = (list, rng) => { for (let i = list.length - 1; i > 0; i--) { const j = rng.next(i + 1); const t = list[i]; list[i] = list[j]; list[j] = t; } return list; };

/**
 * PlaceTraps' marker sweep: the entrance and start flats are safe points, TEXTURE.199 records 15 and 19 are the
 * candidate markers. A marker with no room for a plate, or under its block's water, is counted and dropped.
 */
function sweepMarkers(survey, probe) {
  const candidates = [], floors = [], safe = [];
  let markers = 0, noFloor = 0, wet = 0;
  for (const f of survey.flats) {
    if (f.editor === 'enter' || f.editor === 'start') { safe.push(f.pos); continue; }
    if (f.archive !== 199 || (f.record !== 15 && f.record !== 19)) continue;
    markers++;
    const floor = floorAt(f.pos, probe);
    if (!floor) { noFloor++; continue; }
    if (underWater(floor.point, f.waterLevel ?? survey.waterLevel)) { wet++; continue; }
    candidates.push(floor.point);
    floors.push(floor);
  }
  return { candidates, floors, safe, markers, noFloor, wet };
}

/**
 * AddSpot: the floor under a point. A mod-built level has no DFU markers - this is its fallback. The mod does not
 * dedupe here (two things at one spot give two candidates, and PickSites' spacing thins them later), so nor does
 * this; only BoulderRuns.Find keys its own starts to 2 m cells.
 */
function addSpot(p, candidates, floors, probe, counters) {
  const floor = floorAt(p, probe);
  if (!floor) { counters.noFloor++; return; }
  candidates.push(floor.point);
  floors.push(floor);
}

/** PlaceBoulders: descending runs first, none clashing with another or with a safe point. */
function placeBoulders(survey, probe, rng, safe, counts, settings, out) {
  const k = KIND.Boulder;
  if (!settings.enabled[k] || settings.maxPerDungeon[k] <= 0 || settings.densityPercent <= 0) return [];
  const runs = shuffleTail(findRuns(survey, probe), rng);
  const ordered = [...runs.filter((r) => r.drop > 0.5), ...runs.filter((r) => r.drop <= 0.5)];
  const placed = [];
  for (const run of ordered) {
    if (placed.length >= settings.maxPerDungeon[k]) break;
    const end = add(run.top, scale(run.direction, run.pathLength));
    const clash = placed.some((p) => distanceToPath(run.top, p) < RUN_CLASH || distanceToPath(end, p) < RUN_CLASH || distanceToPath(p.top, run) < RUN_CLASH)
      || safe.some((s) => distanceToPath(s, run) < SAFE_RADIUS);
    if (clash) continue;
    out.push({ kind: k, seed: rng.next(), at: run.top, run });
    placed.push(run);
    counts[k]++;
  }
  return placed;
}

/** PlaceCeilings: a closed room takes either the descending ceiling or the closing walls, never both. */
function placeCeilings(survey, probe, rng, safe, counts, settings, out) {
  const sq = KIND.SquareCeiling, rc = KIND.RectCeiling, cw = KIND.ClosingWalls;
  const off = (k) => !settings.enabled[k] || settings.maxPerDungeon[k] <= 0;
  if (settings.densityPercent <= 0 || (off(sq) && off(rc) && off(cw))) return [];
  const rooms = shuffleTail(findRooms(survey, probe), rng);
  const placed = [];
  for (const room of rooms) {
    const k = isSquare(room) ? sq : rc;
    const axis = wallAxis(room);
    const ceilingOk = settings.enabled[k] && counts[k] < settings.maxPerDungeon[k];
    const wallsOk = settings.enabled[cw] && counts[cw] < settings.maxPerDungeon[cw] && axis != null;
    if (!ceilingOk && !wallsOk) continue;
    // The coin is drawn before the room is tested, as the mod draws it: an occupied room still spends it.
    const walls = wallsOk && (!ceilingOk || rng.next(2) === 0);
    if (safe.some((s) => roomContains(room, s, -1))) continue;
    out.push(walls ? { kind: cw, seed: rng.next(), at: room.center, room, axis } : { kind: k, seed: rng.next(), at: room.center, room });
    placed.push(room);
    counts[walls ? cw : k]++;
  }
  return placed;
}

/** PlaceChests: treasure piles in position order, shuffled; half the density, capped; open floor, no trap beside. */
function placeChests(survey, probe, rng, safe, counts, settings, out) {
  const k = KIND.Chest;
  if (!settings.enabled[k] || settings.maxPerDungeon[k] <= 0 || settings.densityPercent <= 0) return;
  const loots = shuffleTail([...survey.treasure].sort(byXZ), rng);
  const wanted = Math.min(settings.maxPerDungeon[k], Math.ceil(loots.length * settings.densityPercent / 200));
  for (const loot of loots) {
    if (counts[k] >= wanted) break;
    const floor = lootFloor(loot, probe);
    if (near(floor, safe, SAFE_RADIUS)) continue;
    if (probe.checkBox(add(floor, [0, 0.7, 0]), [0.7, 0.55, 0.7])) continue;
    if (out.some((t) => dist(t.at, floor) < CHEST_CROWD)) continue;
    out.push({ kind: k, seed: rng.next(), at: floor, loot });
    counts[k]++;
  }
}

/** PlaceDoors: closed doors in position order, shuffled; a third of them at density 100; never a trap room's door. */
function placeDoors(survey, rng, safe, rooms, counts, settings, out) {
  const k = KIND.TrappedDoor;
  if (!settings.enabled[k] || settings.maxPerDungeon[k] <= 0 || settings.densityPercent <= 0) return;
  const doors = shuffleTail(survey.doors.filter((d) => d.closed !== false && d.plain !== false).map((d) => d).sort((a, b) => byXZ(a.center, b.center)), rng);
  const wanted = Math.min(settings.maxPerDungeon[k], Math.ceil(doors.length * settings.densityPercent / 300));
  for (const door of doors) {
    if (counts[k] >= wanted) break;
    if (near(door.center, safe, SAFE_RADIUS)) continue;
    if (rooms.some((r) => r.doors.some((rd) => rd.id === door.id))) continue;
    out.push({ kind: k, seed: rng.next(), at: door.center, door: door.id });
    counts[k]++;
  }
}

/**
 * The whole law. `survey` is what the host reads off the dungeon - only its LIVE things (DungeonTrapsMod.Live:
 * a child of an inactive RDB block is not there), already in metres in the dungeon's own frame:
 *   { mapId, locationName, cityCastle, waterLevel, frame: { right, forward },
 *     flats: [{ pos, archive, record, editor: 'enter'|'start'|null, waterLevel }],
 *     treasure: [pos], loots: [pos], doors: [{ id, center, bounds, closed, plain }],
 *     markers: [pos] (quest and action markers), actionBounds: [bounds], playerAt }
 * Returns { traps, report, spots, counts } - traps in the order the mod adds them, each with its own seed.
 */
export function placeTraps(survey, probe, settings, { seedOffset = 0, placed = [] } = {}) {
  const name = survey.locationName ?? '';
  if (survey.cityCastle) return { traps: [], counts: new Array(20).fill(0), spots: 0, report: `${name}: a city castle, no traps.`, refused: [] };

  const swept = sweepMarkers(survey, probe);
  const { candidates, floors, safe } = swept;
  const counters = { noFloor: swept.noFloor };
  if (swept.markers === 0) {
    // A mod built this level (Arena in Daggerfall): its loot, its decorations and the floor beside its doors, in
    // the same order every time, so the traps are too.
    for (const p of survey.loots ?? []) addSpot(p, candidates, floors, probe, counters);
    for (const f of survey.flats) if (f.editor == null && f.archive !== 199) addSpot(f.pos, candidates, floors, probe, counters);
    for (const d of survey.doors) for (const p of doorSideSpots(d.center, survey.frame)) addSpot(p, candidates, floors, probe, counters);
  }
  if (survey.playerAt) safe.push(survey.playerAt);   // a loaded save may stand anywhere

  const clear = [];
  for (const m of survey.markers ?? []) clear.push(m);
  for (const d of survey.doors) for (const p of footprint(d.center, d.bounds)) clear.push(p);
  for (const b of survey.actionBounds ?? []) for (const p of footprint(b.center ?? b, b.bounds ?? b)) clear.push(p);

  const seed = ((survey.mapId | 0) + seedOffset) | 0;
  const sites = pickSites(seed, candidates, safe, clear, settings.densityPercent);
  const rng = randomOf(seed ^ 0x5eed);
  const counts = new Array(20).fill(0);
  const traps = [];
  // BoulderRuns.Find probes from the live flats, the loot and the floor beside each door; CeilingRooms.Find from
  // just inside each door, and no room may hold an entrance, the player or a quest marker.
  const runSurvey = { frame: survey.frame, entrances: safe, flats: survey.flats.map((f) => f.pos), loots: survey.loots ?? [], doorCenters: survey.doors.map((d) => d.center) };
  const runs = placeBoulders(runSurvey, probe, rng, safe, counts, settings, traps);
  const rooms = placeCeilings({ frame: survey.frame, doors: survey.doors, excluded: [...safe, ...(survey.markers ?? [])] }, probe, rng, safe, counts, settings, traps);

  for (const i of sites) {
    const floor = floors[i];
    const p = floor.point;
    const shoot = findWall(p, survey.frame, rng, probe);
    const swing = bladeSwing(p, survey.frame, probe);
    const crush = crusherCeiling(p, probe);
    const blocked = nearPath(p, runs) || inRoom(p, rooms);
    const rock = !inRoom(p, rooms) ? rockfallCeiling(p, probe) : null;
    const log = !blocked ? logSwing(p, survey.frame, probe) : null;
    const net = !blocked ? rockfallCeiling(p, probe) : null;
    const flame = findWall(p, survey.frame, rng, probe, FLAME_MIN, FLAME_MAX_REACH, FLAME_HEIGHT);
    const spear = findWall(p, survey.frame, rng, probe, SPEAR_MIN_REACH, SPEAR_MAX_REACH, SPEAR_HEIGHT);
    const fits = {
      plate: true, shoot: shoot != null, swing: swing != null && !blocked, crush: crush != null && !blocked,
      rockfall: rock != null, log: log != null, net: net != null, flame: flame != null, spear: spear != null,
    };
    const allowed = new Array(20).fill(false);
    for (const k of SITE_KINDS) allowed[k] = fits[kitOf(k).fit] === true && settings.enabled[k] && counts[k] < settings.maxPerDungeon[k];
    const kind = tryChooseKind(rng, allowed);
    if (kind == null) continue;   // every kind that fits here is off or at its maximum
    const trapSeed = rng.next();
    counts[kind]++;
    traps.push({ kind, seed: trapSeed, at: p, material: floor.material ?? null, ...geometryOf(kind, { shoot, swing, crush, rock, log, net, flame, spear }) });
  }
  placeChests(survey, probe, rng, safe, counts, settings, traps);
  placeDoors(survey, rng, safe, rooms, counts, settings, traps);
  // one law two placers: the hand-placed records go through the same fit probes after the seed walk,
  // so the seeded stream is spent exactly as it was before any record existed.
  const byHand = layPlaced(placed, survey, probe, settings, { runs, rooms });
  for (const t of byHand.traps) { traps.push(t); counts[t.kind]++; }

  return { traps, counts, spots: candidates.length, report: report(name, traps, counts, candidates.length, settings, swept, counters), refused: byHand.refused };
}

/** The geometry the drawn trap keeps, by kind. */
function geometryOf(kind, g) {
  switch (kind) {
    case KIND.Arrows: case KIND.Dart: return { wallPoint: g.shoot.wallPoint, direction: g.shoot.direction };
    case KIND.Blade: return { pivot: g.swing.pivot, direction: g.swing.direction, amplitude: g.swing.amplitude };
    case KIND.Crusher: return { ceilingY: g.crush };
    case KIND.Rockfall: return { ceilingY: g.rock };
    case KIND.Net: return { ceilingY: g.net };
    case KIND.Log: return { pivot: g.log.pivot, direction: g.log.direction, arm: g.log.arm, length: g.log.length };
    case KIND.FlameJet: return { wallPoint: g.flame.wallPoint, direction: g.flame.direction };
    case KIND.SpearWall: return { wallPoint: g.spear.wallPoint, direction: g.spear.direction };
    default: return {};
  }
}

/** PlaceTraps' closing log line. */
function report(name, traps, counts, spots, settings, swept, counters) {
  let kinds = '';
  for (let k = 0; k < counts.length; k++) kinds += `${k > 0 ? ', ' : ''}${counts[k]} ${KIND_SECTIONS[k].toLowerCase()}`;
  return `${name}: ${traps.length} traps (${kinds}) on ${spots} suitable spots, density ${settings.densityPercent}% (${swept.markers} markers; ${counters.noFloor} without room for a plate, ${swept.wet} under water).`;
}
