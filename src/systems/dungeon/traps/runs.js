// Dungeon Traps 1.2.1 (GoatBoy-11) - BoulderRuns.cs: a boulder corridor found by probing the geometry (no corridor
// list exists in DFU's blocks): flat or descending from Top along Direction, walled both sides for CorridorLength
// metres, then an escape to the side for whoever runs ahead; and the run's own PointAt / DistanceToPath.
import { add, cross, dot, flatDist, lerp, scale, sub, UP, DOWN } from './vec.js';
import { SAFE_RADIUS } from './rules.js';

export const RADIUS = 0.9;
export const MIN_CORRIDOR = 15;
const MAX_HALF_WIDTH = 3;   // wider than this on a side: not a corridor wall
const MAX_RUN = 60;
const MAX_STEP_DOWN = 0.8, MAX_STEP_UP = 0.1;

/** BoulderRun.PointAt: the floor point `metres` down the run (the floor heights are per metre from Top). */
export function pointAt(run, metres) {
  const i = Math.max(0, Math.min(run.floor.length - 1, Math.floor(metres)));
  const j = Math.min(i + 1, run.floor.length - 1);
  const y = lerp(run.floor[i], run.floor[j], Math.max(0, Math.min(1, metres - i)));
  const p = add(run.top, scale(run.direction, metres));
  return [p[0], y, p[2]];
}

/** BoulderRuns.DistanceToPath: flat distance to the run's line plus half the height difference. */
export function distanceToPath(point, run) {
  const a = run.top, b = add(run.top, scale(run.direction, run.pathLength));
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  const t = l2 > 0 ? Math.max(0, Math.min(1, dot(sub(point, a), ab) / l2)) : 0;
  const c = add(a, scale(ab, t));
  return flatDist(point, c) + Math.abs(point[1] - pointAt(run, t * run.pathLength)[1]) * 0.5;
}

/** AddStart: the floor under a start, keyed to 2 m cells so one floor spot starts one probe. */
function addStart(p, starts, seen, probe) {
  const floor = probe.ray(add(p, [0, 0.5, 0]), DOWN, 8);
  if (!floor || floor.normal[1] < 0.7) return;
  const f = floor.point;
  const key = `${Math.round(f[0] / 2)},${Math.round(f[1])},${Math.round(f[2] / 2)}`;
  if (seen.has(key)) return;
  seen.add(key);
  starts.push(f);
}

/** Walls on both sides within MaxHalfWidth at boulder-centre height: the distance, -1 open, -2 a door. */
function sideDistance(floor, dir, probe) {
  const h = probe.ray(add(floor, [0, RADIUS, 0]), dir, MAX_HALF_WIDTH);
  if (!h) return -1;
  if (h.door != null) return -2;
  return h.distance;
}
const sides = (floor, side, probe) => [sideDistance(floor, scale(side, -1), probe), sideDistance(floor, side, probe)];

/** Floor ahead of a floor point within the allowed step; NaN if none. */
function floorAt(from, to, stepUp, stepDown, probe) {
  const h = probe.ray([to[0], from[1] + 1.2, to[2]], DOWN, 1.2 + stepDown + 0.5);
  if (!h) return NaN;
  const dy = h.point[1] - from[1];
  return dy <= stepUp && dy >= -stepDown ? h.point[1] : NaN;
}

/** Room for the ball: nothing within (almost) its radius round its centre, and head room above. */
const fits = (floor, probe) => !probe.checkSphere(add(floor, [0, RADIUS + 0.05, 0]), RADIUS * 0.9) && !probe.ray(add(floor, [0, 0.1, 0]), UP, 2 * RADIUS + 0.2);

function sideFloor(floor, dir, probe) {
  const p = add(floor, scale(dir, 2.5));
  const h = probe.ray([p[0], floor[1] + 1.2, p[2]], DOWN, 2);
  return !!h && Math.abs(h.point[1] - floor[1]) < 0.6;
}

/** A side door, or a side passage with floor at about the corridor's level; null if neither. */
function escape(floor, side, left, right, probe) {
  if (left === -2) return 'door left';
  if (right === -2) return 'door right';
  if (left === -1 && sideFloor(floor, scale(side, -1), probe)) return 'passage left';
  if (right === -1 && sideFloor(floor, side, probe)) return 'passage right';
  return null;
}

function probeRun(start, d, entrances, probe) {
  const side = cross(UP, d);
  let [left, right] = sides(start, side, probe);
  if (left < 0 || right < 0 || left + right < 2 * RADIUS + 0.2) return null;
  const p = add(start, scale(side, (right - left) / 2));
  if (!fits(p, probe)) return null;
  // Back up the corridor (uphill or level) to its top end.
  let top = p;
  for (let i = 0; i < MAX_RUN; i++) {
    const next = sub(top, d);
    const y = floorAt(top, next, MAX_STEP_DOWN, MAX_STEP_UP, probe);
    if (Number.isNaN(y)) break;
    next[1] = y;
    [left, right] = sides(next, side, probe);
    if (left < 0 || right < 0 || !fits(next, probe)) break;
    top = next;
  }
  const run = { top, direction: d, floor: [top[1]], corridorLength: 0, pathLength: 0, escape: '', drop: 0 };
  let cur = top;
  let walled = true;
  for (let i = 1; i <= MAX_RUN; i++) {
    const next = add(top, scale(d, i));
    const y = floorAt(cur, next, MAX_STEP_UP, MAX_STEP_DOWN, probe);
    if (Number.isNaN(y)) break;
    next[1] = y;
    if (!fits(next, probe)) break;
    if (walled) {
      [left, right] = sides(next, side, probe);
      const e = escape(next, side, left, right, probe);
      if (e != null) { walled = false; run.corridorLength = i; run.escape = e; run.drop = top[1] - y; }
      else if (left < 0 || right < 0) return null;
    }
    run.floor.push(y);
    cur = next;
  }
  run.pathLength = run.floor.length - 1;
  if (walled || run.corridorLength < MIN_CORRIDOR || run.pathLength < run.corridorLength + 1) return null;
  for (const e of entrances) if (distanceToPath(e, run) < SAFE_RADIUS) return null;
  return run;
}

/**
 * BoulderRuns.Find: every distinct corridor, probed from the floor under the live flats and loot piles and beside
 * the live doors, in position order, along the dungeon's four axes. `survey` = { flats: [pos], loots: [pos],
 * doorCenters: [pos], entrances: [pos], frame: { right, forward } }.
 */
export function findRuns(survey, probe) {
  const starts = [], seen = new Set();
  for (const p of survey.flats) addStart(p, starts, seen, probe);
  for (const p of survey.loots) addStart(p, starts, seen, probe);
  for (const c of survey.doorCenters) for (const axis of [survey.frame.forward, survey.frame.right]) { addStart(add(c, scale(axis, 1.5)), starts, seen, probe); addStart(sub(c, scale(axis, 1.5)), starts, seen, probe); }
  starts.sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[2] !== b[2] ? a[2] - b[2] : a[1] - b[1]));
  const runs = [];
  const dirs = [survey.frame.forward, survey.frame.right, scale(survey.frame.forward, -1), scale(survey.frame.right, -1)];
  for (const s of starts) for (const d of dirs) {
    const run = probeRun(s, d, survey.entrances, probe);
    if (!run) continue;
    const duplicate = runs.some((r) => dot(r.direction, run.direction) > 0.9 && dot(sub(r.top, run.top), sub(r.top, run.top)) < 4);
    if (!duplicate) runs.push(run);
  }
  return runs;
}

/** BoulderTrap.WirePosition: a little past the middle, so whoever trips it is nearer the escape than the boulder. */
export const wirePosition = (run) => Math.max(7, Math.min(run.corridorLength - 4, run.corridorLength * 0.55));
