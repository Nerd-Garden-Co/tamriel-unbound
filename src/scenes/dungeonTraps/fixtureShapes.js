// Every face is emitted with both windings: the mod's thin parts are seen from both sides and the port's culling
// handedness is not Unity's.
import { SPIKE_HEIGHT } from '../../systems/dungeon/traps/plates.js';
import { BLADE_RADIUS } from '../../systems/dungeon/traps/fits.js';
import { SLAB, SPIKE_LENGTH, spikeGrid } from '../../systems/dungeon/traps/ceilings.js';
import { NET_CELLS } from '../../systems/dungeon/traps/drops.js';

const SPIKE_ROWS = 4, SPIKE_SPACING = 0.36, SPIKE_HALF = 0.07, HOLE_RADIUS = 0.095, HOLE_SEGMENTS = 16;
const BLADE_SEGMENTS = 12, CYLINDER_SIDES = 20, SPHERE_RINGS = 12, SPHERE_SIDES = 16, CEILING_SPIKE_HALF = 0.07;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 0 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; };

function shape() {
  const positions = [], normals = [], uvs = [], indices = [];
  const tri = (a, b, c, ua = [0, 0], ub = [1, 0], uc = [0, 1]) => {
    const n = unit(cross(sub(b, a), sub(c, a)));
    for (const [p, u, nn] of [[a, ua, n], [b, ub, n], [c, uc, n], [a, ua, n.map((x) => -x)], [c, uc, n.map((x) => -x)], [b, ub, n.map((x) => -x)]]) {
      indices.push(positions.length / 3);
      positions.push(p[0], p[1], p[2]); normals.push(nn[0], nn[1], nn[2]); uvs.push(u[0], u[1]);
    }
  };
  const quad = (a, b, c, d) => { tri(a, b, c, [0, 0], [1, 0], [1, 1]); tri(a, c, d, [0, 0], [1, 1], [0, 1]); };
  return { tri, quad, done: () => ({ positions, normals, uvs, indices }) };
}

/** Unity's cube: -0.5..0.5 on each axis, the whole picture on every face. */
export function boxShape() {
  const s = shape(), h = 0.5;
  const c = (x, y, z) => [x * h, y * h, z * h];
  s.quad(c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1));
  s.quad(c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1));
  s.quad(c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1));
  s.quad(c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1));
  s.quad(c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1));
  s.quad(c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1));
  return s.done();
}

/** Unity's quad: -0.5..0.5 in x and y, facing -z. */
export function quadShape() {
  const s = shape();
  s.quad([-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]);
  return s.done();
}

/** Unity's cylinder: radius 0.5, y -1..1, capped. */
export function cylinderShape() {
  const s = shape();
  const ring = (k) => { const a = 2 * Math.PI * k / CYLINDER_SIDES; return [Math.cos(a) * 0.5, Math.sin(a) * 0.5]; };
  for (let k = 0; k < CYLINDER_SIDES; k++) {
    const [x0, z0] = ring(k), [x1, z1] = ring(k + 1);
    s.quad([x0, -1, z0], [x1, -1, z1], [x1, 1, z1], [x0, 1, z0]);
    s.tri([0, 1, 0], [x0, 1, z0], [x1, 1, z1]);
    s.tri([0, -1, 0], [x1, -1, z1], [x0, -1, z0]);
  }
  return s.done();
}

export function sphereShape() {
  const s = shape();
  const at = (i, j) => { const t = Math.PI * i / SPHERE_RINGS, p = 2 * Math.PI * j / SPHERE_SIDES; return [Math.sin(t) * Math.cos(p) * 0.5, Math.cos(t) * 0.5, Math.sin(t) * Math.sin(p) * 0.5]; };
  for (let i = 0; i < SPHERE_RINGS; i++) for (let j = 0; j < SPHERE_SIDES; j++) s.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
  return s.done();
}

const grid4 = (fn) => { for (let x = 0; x < SPIKE_ROWS; x++) for (let z = 0; z < SPIKE_ROWS; z++) fn([(x - (SPIKE_ROWS - 1) / 2) * SPIKE_SPACING, 0, (z - (SPIKE_ROWS - 1) / 2) * SPIKE_SPACING]); };

/** SpikeTrap.SpikeMesh: a 4 x 4 bed of four-sided spikes, bases at y = 0. */
export function spikeBedShape() {
  const s = shape();
  grid4((c) => {
    const tip = [c[0], SPIKE_HEIGHT, c[2]];
    const b = [[-SPIKE_HALF, -SPIKE_HALF], [-SPIKE_HALF, SPIKE_HALF], [SPIKE_HALF, SPIKE_HALF], [SPIKE_HALF, -SPIKE_HALF]].map(([dx, dz]) => [c[0] + dx, 0, c[2] + dz]);
    for (let k = 0; k < 4; k++) s.tri(b[k], tip, b[(k + 1) % 4]);
  });
  return s.done();
}

/** SpikeTrap.HoleMesh: a round hole under each spike, facing up. */
export function spikeHolesShape() {
  const s = shape();
  grid4((c) => {
    for (let k = 0; k < HOLE_SEGMENTS; k++) {
      const a0 = 2 * Math.PI * k / HOLE_SEGMENTS, a1 = 2 * Math.PI * (k + 1) / HOLE_SEGMENTS;
      s.tri(c, [c[0] + Math.cos(a1) * HOLE_RADIUS, 0, c[2] + Math.sin(a1) * HOLE_RADIUS], [c[0] + Math.cos(a0) * HOLE_RADIUS, 0, c[2] + Math.sin(a0) * HOLE_RADIUS]);
    }
  });
  return s.done();
}

/** BladeTrap.BladeMesh: the lower half disc of the blade's radius, in the swing plane. */
export function bladeShape() {
  const s = shape();
  for (let i = 1; i <= BLADE_SEGMENTS; i++) {
    const t0 = Math.PI + Math.PI * (i - 1) / BLADE_SEGMENTS, t1 = Math.PI + Math.PI * i / BLADE_SEGMENTS;
    s.tri([0, 0, 0], [Math.cos(t0) * BLADE_RADIUS, Math.sin(t0) * BLADE_RADIUS, 0], [Math.cos(t1) * BLADE_RADIUS, Math.sin(t1) * BLADE_RADIUS, 0]);
  }
  return s.done();
}

/** Ceiling.SpikeMesh: a grid of downward spikes under a slab, halfX by halfZ. */
export function ceilingSpikesShape(halfX, halfZ) {
  const s = shape();
  const { nx, nz } = spikeGrid(halfX, halfZ);
  const y0 = -SLAB / 2;
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      const c = [-halfX + i * (halfX * 2 / nx), y0, -halfZ + j * (halfZ * 2 / nz)];
      const tip = [c[0], y0 - SPIKE_LENGTH, c[2]];
      const h = CEILING_SPIKE_HALF;
      const b = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([dx, dz]) => [c[0] + dx, y0, c[2] + dz]);
      for (let k = 0; k < 4; k++) s.tri(b[k], tip, b[(k + 1) % 4]);
    }
  }
  return s.done();
}

/** NetTrap's grid over the law's own vertices (drops.js netVertices / netShape), local to the net's floor point. */
export function netGridShape(verts) {
  const s = shape();
  const n = NET_CELLS + 1;
  const v = (x, z) => verts[z * n + x];
  for (let z = 0; z < NET_CELLS; z++) for (let x = 0; x < NET_CELLS; x++) s.quad(v(x, z), v(x + 1, z), v(x + 1, z + 1), v(x, z + 1));
  return s.done();
}
