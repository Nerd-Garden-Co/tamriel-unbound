// Action doors on the mesh (the twin of tuo-characters nav/doors.rs): a door is baked as passable floor that
// carries a flag, so a route may cross it at a cost (the motor opens it) or refuse it, instead of a wall no foe
// can follow the player through. Every number and test here is the Rust law's, to the operation.

/** The poly flag: 0 no door (or one standing open), 1 a closed door, 1 + lock a locked one. */
export const DOOR_CLOSED = 1;
/** The footprint grows by one cell each way: the erosion ring beside the jambs is where the threshold's poly is. */
export const DOOR_MARGIN_CELLS = 1;
/** A door flags the polys on its own floor: this far under its sill, up to its lintel. */
export const DOOR_BELOW_M = 0.5;
/** Route cost of crossing a door, in metres of walk (a closed door is a pause; a lock is a longer one). */
export const DOOR_COST_CLOSED_M = 1;
export const DOOR_COST_LOCKED_M = 4;
export const DOOR_COST_PER_LOCK_M = 0.05;

/** `d`: { x0, x1, y0, y1, z0, z1, lock, open } - a door's closed slab in world space and its starting lock. */
export function doorFlag(d) {
  if (d.open) return 0;
  return d.lock > 0 ? DOOR_CLOSED + d.lock : DOOR_CLOSED;
}

export function doorCostM(flag) {
  if (flag === 0) return 0;
  if (flag === DOOR_CLOSED) return DOOR_COST_CLOSED_M;
  return DOOR_COST_LOCKED_M + (flag - DOOR_CLOSED) * DOOR_COST_PER_LOCK_M;
}

/** Which doors a query may route through: 'through' every door at its cost, 'unlocked' closed doors only,
 *  'never' no door at all. */
export function doorAllowed(rule, flag) {
  if (rule === 'never') return flag === 0;
  if (rule === 'unlocked') return flag <= DOOR_CLOSED;
  return true;
}

// A convex poly (grid space, [x, z] pairs) against an axis-aligned box (grid space): separated on the box's axes
// or on one of the poly's edge normals, else they overlap.
function polyMeetsBox(verts, x0, x1, z0, z1) {
  let px0 = Infinity, px1 = -Infinity, pz0 = Infinity, pz1 = -Infinity;
  for (const [x, z] of verts) { px0 = Math.min(px0, x); px1 = Math.max(px1, x); pz0 = Math.min(pz0, z); pz1 = Math.max(pz1, z); }
  if (px1 < x0 || px0 > x1 || pz1 < z0 || pz0 > z1) return false;
  const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const n = verts.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = verts[i], [bx, bz] = verts[(i + 1) % n];
    const nx = bz - az, nz = ax - bx;
    if (nx === 0 && nz === 0) continue;
    let pmin = Infinity, pmax = -Infinity;
    for (const [x, z] of verts) { const d = x * nx + z * nz; pmin = Math.min(pmin, d); pmax = Math.max(pmax, d); }
    let cmin = Infinity, cmax = -Infinity;
    for (const [x, z] of corners) { const d = x * nx + z * nz; cmin = Math.min(cmin, d); cmax = Math.max(cmax, d); }
    if (pmax < cmin || cmax < pmin) return false;
  }
  return true;
}

/** Flag every poly a door's closed slab stands on; a poly under two doors takes the costlier flag. */
export function markDoorPolys(chf, doors) {
  const { cs, xmin, zmin } = chf;
  const mesh = chf.mesh;
  if (!mesh) return;
  for (const d of doors ?? []) {
    const flag = doorFlag(d);
    if (flag === 0) continue;
    const x0 = (d.x0 - xmin) / cs - DOOR_MARGIN_CELLS, x1 = (d.x1 - xmin) / cs + DOOR_MARGIN_CELLS;
    const z0 = (d.z0 - zmin) / cs - DOOR_MARGIN_CELLS, z1 = (d.z1 - zmin) / cs + DOOR_MARGIN_CELLS;
    for (const p of mesh.polys) {
      if ((p.door ?? 0) >= flag) continue;
      let y = 0; for (const v of p.verts) y += mesh.verts[v].y; y /= p.verts.length;
      if (y < d.y0 - DOOR_BELOW_M || y > d.y1) continue;
      const g = p.verts.map((v) => [mesh.verts[v].x, mesh.verts[v].z]);
      if (polyMeetsBox(g, x0, x1, z0, z1)) p.door = flag;
    }
  }
}

/** The highest door flag on a corridor of polys. */
export function corridorDoor(mesh, corridor) {
  let m = 0; for (const p of corridor) m = Math.max(m, mesh.polys[p].door ?? 0); return m;
}
