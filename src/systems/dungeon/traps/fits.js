// Dungeon Traps 1.2.1 (GoatBoy-11) - the geometry each moving or falling kind needs at a spot, probed before the
// kind is drawn: BladeTrap.FindSwing, CrusherTrap.FindCeiling, RockfallTrap.FindCeiling, LogTrap.FindSwing.
import { add, cross, deg2rad, pose, scale, toWorld, DOWN, UP } from './vec.js';

export const BLADE_RADIUS = 0.65, BLADE_HUB = 1.0, BLADE_MIN_ANGLE = 30, BLADE_MAX_ANGLE = 55;
export const CRUSHER_SIZE = 2.4;
export const ROCKFALL_AREA = 1.3;
export const LOG_RAISED = 70, LOG_RADIUS = 0.28, LOG_HUB = 1;

/** The point hung `down` below a pivot in the swing frame at `angle`. */
export const hung = (pivot, direction, angle, down, along = 0) => toWorld(pose(direction, angle), pivot, [along, -down, 0]);

function swingClear(pivot, arm, direction, amplitude, probe) {
  for (let a = -amplitude; a <= amplitude + 0.01; a += 5) {
    const r = pose(direction, a);
    const blade = hung(pivot, direction, a, arm + BLADE_RADIUS / 2);
    if (probe.checkBox(blade, [BLADE_RADIUS + 0.1, BLADE_RADIUS / 2 + 0.05, 0.1], r)) return false;
    for (let k = 1; k <= 3; k++) if (probe.checkSphere(hung(pivot, direction, a, arm * k / 4), 0.08)) return false;
  }
  return true;
}

/** A ceiling high enough (arm >= 1.2) and the widest clear swing (30-55 degrees, by 5) along one of the axes. */
export function bladeSwing(floor, frame, probe) {
  const ceiling = probe.ray(add(floor, [0, 0.1, 0]), UP, 8);
  if (!ceiling) return null;
  const arm = ceiling.point[1] - floor[1] - BLADE_HUB;
  if (arm < 1.2) return null;
  const pivot = ceiling.point;
  let amplitude = 0, direction = null;
  for (const d of [frame.forward, frame.right]) {
    let a = BLADE_MAX_ANGLE;
    while (a >= BLADE_MIN_ANGLE && !swingClear(pivot, arm, d, a, probe)) a -= 5;
    if (a >= BLADE_MIN_ANGLE && a > amplitude) { amplitude = a; direction = d; }
  }
  return amplitude >= BLADE_MIN_ANGLE ? { pivot, direction, amplitude } : null;
}

/** Level floor and a flat ceiling 2.2-5 m up over the whole platform, and nothing in the column between. */
export function crusherCeiling(floor, probe) {
  const up = probe.ray(add(floor, [0, 0.1, 0]), UP, 5.2);
  if (!up) return null;
  const height = up.point[1] - floor[1];
  if (height < 2.2 || height > 5) return null;
  const r = CRUSHER_SIZE / 2;
  for (const c of [[r, 0, r], [r, 0, -r], [-r, 0, r], [-r, 0, -r]]) {
    const from = add(add(floor, [0, 0.5, 0]), c);
    const corner = probe.ray(from, UP, 5.2), under = probe.ray(from, DOWN, 1);
    if (!corner || Math.abs(corner.point[1] - up.point[1]) > 0.1 || !under || Math.abs(under.point[1] - floor[1]) > 0.1) return null;
  }
  if (probe.checkBox(add(floor, [0, height / 2, 0]), [r, height / 2 - 0.12, r])) return null;
  return up.point[1];
}

/** A ceiling 2.4-7 m up over the whole spot (the four Area points too), for rocks to fall from. */
export function rockfallCeiling(floor, probe) {
  const up = probe.ray(add(floor, [0, 0.1, 0]), UP, 7);
  if (!up) return null;
  if (up.point[1] - floor[1] < 2.4) return null;
  const A = ROCKFALL_AREA;
  for (const c of [[A, 0, 0], [-A, 0, 0], [0, 0, A], [0, 0, -A]]) if (!probe.ray(add(add(floor, [0, 0.5, 0]), c), UP, 7)) return null;
  return up.point[1];
}

function logClear(pivot, arm, d, length, probe) {
  const across = cross(d, UP);
  for (let a = -LOG_RAISED; a <= LOG_RAISED + 0.01; a += 10) {
    const r = pose(d, a);
    if (probe.checkBox(hung(pivot, d, a, arm), [LOG_RADIUS + 0.05, LOG_RADIUS + 0.05, length / 2], r)) return false;
    for (const s of [-0.35, 0.35]) if (probe.checkSphere(add(hung(pivot, d, a, arm / 2), scale(across, s * length)), 0.05)) return false;
  }
  return true;
}

/** A ceiling 2.3-5 m up and room for a log across the passage to swing 70 degrees each way along one of the axes. */
export function logSwing(floor, frame, probe) {
  const ceiling = probe.ray(add(floor, [0, 0.1, 0]), UP, 6);
  if (!ceiling) return null;
  const arm = ceiling.point[1] - floor[1] - LOG_HUB;
  if (arm < 1.3 || arm > 4) return null;
  for (const d of [frame.forward, frame.right]) {
    const across = cross(d, UP);
    const hub = add(floor, [0, LOG_HUB, 0]);
    const l = probe.ray(hub, scale(across, -1), 3), rr = probe.ray(hub, across, 3);
    const left = l ? l.distance : 3, right = rr ? rr.distance : 3;
    const len = Math.min(2.4, left + right - 0.4);
    if (len < 1.2) continue;
    const p = add(ceiling.point, scale(across, (right - left) / 2));
    if (logClear(p, arm, d, len, probe)) return { pivot: p, direction: d, arm, length: len };
  }
  return null;
}

/** A real pendulum's period for the blade's arm (BladeTrap.Setup). */
export const bladePeriod = (armLength) => 2 * Math.PI * Math.sqrt((armLength + BLADE_RADIUS / 2) / 9.81);
/** BladeTrap.Angle at time t. */
export const bladeAngle = (trap, t) => trap.amplitude * Math.sin(2 * Math.PI * t / trap.period + trap.phase);
export { deg2rad };
