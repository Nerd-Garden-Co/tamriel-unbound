// Dungeon Traps 1.2.1 (GoatBoy-11) - the wall-fed plates: ArrowTrap, DartTrap (poisoned), FlameJetTrap, SpearWallTrap,
// and TrapArrow, the arrow's flight (22 m/s, a 0.08 m sphere, 30 m, the first living thing hurt, walls stop it).
import { add, lookFrame, norm, scale, sub } from './vec.js';
import { PLATE_SIZE } from './floor.js';
import { burn, findLiving, hurt, poison, VENOMS } from './hurt.js';

export const ARROW_SPEED = 22, ARROW_RADIUS = 0.08, ARROW_RANGE = 30, ARROW_MODEL = 99800;
export const FLAME_SECONDS = 1.3, FLAME_HEIGHT = 1.0, FLAME_HIT_INTERVAL = 0.5, FLAME_MAX_REACH = 4.5;
export const SPEAR_MIN_REACH = 1, SPEAR_MAX_REACH = 2.6;
export const SPEAR_HOLES = Object.freeze([[-0.45, 1.25], [0, 0.85], [0.45, 1.2]]);

/** ArrowTrap.Setup: the launch point a little off the wall, the slot on it. */
export function arrowGeometry(wallPoint, direction) {
  const d = norm(direction);
  return { direction: d, launch: add(wallPoint, scale(d, 0.3)), slot: add(wallPoint, scale(d, 0.01)) };
}
export const arrowTimeline = () => [{ t: 0.15, sound: 'ArrowShoot', at: 'launch' }, { t: 0.15, shoot: 1 }, { t: 1.65, end: true }];
/** DartTrap: a smaller arrow (0.45), sooner (0.1 s), quieter (0.6), the venom off the seed. */
export const dartTimeline = () => [{ t: 0.1, sound: 'ArrowShoot', at: 'launch', volume: 0.6 }, { t: 0.1, shoot: 0.45 }, { t: 1.6, end: true }];
export const venomOf = (rng) => rng.next(VENOMS.length);

/** A trap arrow in flight. */
export const shootArrow = (owner, from, direction, scaleFactor = 1) => ({ owner, pos: [...from], direction: norm(direction), scale: scaleFactor, travelled: 0, stopped: false, gone: false });

/**
 * TrapArrow.Update for one frame: a sphere cast of one step against the dungeon and the living; a living hit is
 * hurt and the trap's OnArrowHit runs (darts poison); a wall stops the arrow where it sticks for 4 s.
 */
export function arrowStep(arrow, world, dt) {
  if (arrow.stopped || arrow.gone) return null;
  const step = ARROW_SPEED * dt;
  const end = add(arrow.pos, scale(arrow.direction, step));
  let nearest = null;
  for (const e of world.living) {
    if (!(e.health > 0)) continue;
    const t = segmentHitsCapsule(arrow.pos, end, e, ARROW_RADIUS);
    if (t != null && (!nearest || t < nearest.t)) nearest = { t, e };
  }
  const wall = world.probe.ray(arrow.pos, arrow.direction, step + ARROW_RADIUS);
  if (wall && (!nearest || wall.distance - ARROW_RADIUS < nearest.t * step)) {
    arrow.pos = sub(wall.point, scale(arrow.direction, 0.3));
    arrow.stopped = true;
    return { stuck: arrow.pos, sound: 'ArrowHit', volume: 0.5, gone: 4 };
  }
  if (nearest) {
    const at = add(arrow.pos, scale(arrow.direction, nearest.t * step));
    const hit = hurt(arrow.owner, nearest.e, at, world);
    const poisoned = arrow.owner.onArrowHit ? arrow.owner.onArrowHit(nearest.e, world) : null;
    arrow.gone = true;
    return { hit, poisoned, sound: 'ArrowHit', at };
  }
  arrow.pos = end;
  arrow.travelled += step;
  if (arrow.travelled > ARROW_RANGE) { arrow.gone = true; return { gone: 0 }; }
  return null;
}

/** The fraction along a->b where a sphere of r first touches an entity's capsule (as a box), or null. */
function segmentHitsCapsule(a, b, e, r) {
  const er = (e.radius ?? 0.3) + r, eh = (e.height ?? 1.8) / 2 + r;
  const d = sub(b, a);
  let t0 = 0, t1 = 1;
  const lo = [e.pos[0] - er, e.pos[1] - eh, e.pos[2] - er], hi = [e.pos[0] + er, e.pos[1] + eh, e.pos[2] + er];
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-12) { if (a[k] < lo[k] || a[k] > hi[k]) return null; continue; }
    let x = (lo[k] - a[k]) / d[k], y = (hi[k] - a[k]) / d[k];
    if (x > y) [x, y] = [y, x];
    t0 = Math.max(t0, x); t1 = Math.min(t1, y);
    if (t0 > t1) return null;
  }
  return t0;
}

/** DartTrap.OnArrowHit: the venom, through the poison gate. */
export function dartHit(trap, target, world) {
  if (!poison(target, VENOMS[trap.venom], world, world.testNoSave)) return false;
  trap.poisoned = (trap.poisoned ?? 0) + 1;
  trap.lastHit = `${target.name ?? target.id} poisoned`;
  return true;
}

/** FlameJetTrap.Setup: the nozzle just off the wall, the jet's length to the plate's far edge. */
export function flameGeometry(at, wallPoint, direction) {
  const d = norm(direction);
  const flat = sub(at, wallPoint); flat[1] = 0;
  return { direction: d, nozzle: add(wallPoint, scale(d, 0.1)), length: Math.hypot(flat[0], flat[2]) + PLATE_SIZE };
}
/** FlameJetTrap.Fire: 0.2 s, then the jet for 1.3 s (stepped: hitFlame), then 1.5 s. */
export const flameTimeline = () => [{ t: 0.2, sound: 'SpellImpactFire', at: 'nozzle' }, { t: 0.2, sound: 'Burning' }, { t: 0.2, light: 'flame' }, { t: 0.2, jet: FLAME_SECONDS }, { t: 0.2 + FLAME_SECONDS, unlight: 'flame' }, { t: 0.2 + FLAME_SECONDS + 1.5, end: true }];
/** The jet's box: 0.6 x 0.7 x length/2 along the direction, from the nozzle; a burn per entity every 0.5 s. */
export function hitFlame(trap, world, nextHit) {
  const along = lookFrame(trap.direction);
  const out = [];
  for (const e of findLiving(world.living, add(trap.nozzle, scale(trap.direction, trap.length / 2)), [0.6, 0.7, trap.length / 2], along)) {
    const due = nextHit.get(e.id);
    if (due != null && world.time < due) continue;
    nextHit.set(e.id, world.time + FLAME_HIT_INTERVAL);
    const b = burn(trap, e, add(e.pos, [0, 0.5, 0]), world);
    if (b) out.push(b);
  }
  return out;
}

/** SpearWallTrap.Setup: the wall point at floor height, the reach to the plate's middle plus half a plate. */
export function spearGeometry(at, wallPoint, direction) {
  const d = norm(direction);
  const wp = [wallPoint[0], at[1], wallPoint[2]];
  const flat = sub(at, wp); flat[1] = 0;
  return { direction: d, wallPoint: wp, reach: Math.hypot(flat[0], flat[2]) + PLATE_SIZE / 2 };
}
export const spearTimeline = () => [{ t: 0.25, show: 'spears', sound: 'SwingHighPitch' }, { t: 0.25, move: ['spears', 'home', 'wall', 0.12] }, { t: 0.37, hit: 'spears' }, { t: 1.17, sound: 'ActivateRatchet', pitch: 0.7 }, { t: 1.17, move: ['spears', 'wall', 'home', 0.6] }, { t: 1.77, hide: 'spears' }, { t: 3.27, end: true }];
/** The thrust's box: 0.65 x 0.45 x reach/2, 1.05 m up, from the wall along the direction. */
export function hitSpears(trap, world) {
  trap.thrusts = (trap.thrusts ?? 0) + 1;
  const mid = add(add(trap.wallPoint, scale(trap.direction, trap.reach / 2)), [0, 1.05, 0]);
  return findLiving(world.living, mid, [0.65, 0.45, trap.reach / 2], lookFrame(trap.direction)).map((e) => hurt(trap, e, add(e.pos, [0, 0.4, 0]), world)).filter(Boolean);
}
export const spearHome = (trap) => sub(trap.wallPoint, scale(trap.direction, trap.reach + 0.1));
