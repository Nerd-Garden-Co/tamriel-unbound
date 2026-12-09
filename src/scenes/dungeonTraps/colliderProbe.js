// Dungeon Traps - the law's Physics (probe.js's contract) answered from the real dungeon collider instead of the
// pins' box world. ray / checkSphere / checkCapsule / linecast map cleanly onto the collider's own exact queries;
// the Rust twin (crates/tuo-stages/src/dungeon_traps_host/soup_probe.rs) answers the same four against the build's
// triangle soup. The four MUST agree between the two trees at LAY time or two players lay different traps.
//
// checkBox is the Rust's own test (soup_probe.rs check_box / tri_box_overlap): the box's world bounds against every
// triangle near them, exactly. A bounding sphere round a plate's clearance box reaches below the floor it stands on,
// so every marker of a real dungeon read "no room for a plate" and a level laid nothing but its boulder runs.
import { boxBounds, IDENTITY } from '../../systems/dungeon/traps/vec.js';

const ONLY_DUNGEON = Object.freeze({ only: Object.freeze(['dungeon']) });

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (d) => Math.hypot(d[0], d[1], d[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const UNITS = Object.freeze([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);

export function triBoxOverlap(c, h, tri) {
  const v = tri.map((p) => sub(p, c));
  const e = [sub(v[1], v[0]), sub(v[2], v[1]), sub(v[0], v[2])];
  const apart = (a) => {
    const p0 = dot(v[0], a), p1 = dot(v[1], a), p2 = dot(v[2], a);
    const r = h[0] * Math.abs(a[0]) + h[1] * Math.abs(a[1]) + h[2] * Math.abs(a[2]);
    return Math.min(p0, p1, p2) > r || Math.max(p0, p1, p2) < -r;
  };
  for (const u of UNITS) for (const ed of e) if (apart(cross(u, ed))) return false;
  for (const u of UNITS) if (apart(u)) return false;
  return !apart(cross(e[0], e[1]));
}

const worldTri = (tri, t, R) => (!R && !t[0] && !t[1] && !t[2] ? tri : tri.map((p) => (R
  ? [R[0] * p[0] + R[3] * p[1] + R[6] * p[2] + t[0], R[1] * p[0] + R[4] * p[1] + R[7] * p[2] + t[1], R[2] * p[0] + R[5] * p[1] + R[8] * p[2] + t[2]]
  : [p[0] + t[0], p[1] + t[1], p[2] + t[2]])));

// The lay asks thousands of boxes of one resting level; filing its triangles once by ground cell keeps each ask local.
const CELL = 2;
function triangleCells(collider) {
  const cells = new Map(), tris = [];
  for (const bucket of collider._near(-1e9, 1e9, -1e9, 1e9, [])) {
    const t = bucket.t(), R = bucket.r ? bucket.r() : null;
    for (const local of bucket.tris) {
      const tri = worldTri(local, t, R);
      const lo = [0, 1, 2].map((k) => Math.min(tri[0][k], tri[1][k], tri[2][k])), hi = [0, 1, 2].map((k) => Math.max(tri[0][k], tri[1][k], tri[2][k]));
      const i = tris.push({ tri, lo, hi }) - 1;
      for (let gx = Math.floor(lo[0] / CELL); gx <= Math.floor(hi[0] / CELL); gx++) {
        for (let gz = Math.floor(lo[2] / CELL); gz <= Math.floor(hi[2] / CELL); gz++) {
          const key = `${gx},${gz}`;
          const list = cells.get(key);
          if (list) list.push(i); else cells.set(key, [i]);
        }
      }
    }
  }
  return { cells, tris, seen: new Uint32Array(tris.length), stamp: 0 };
}

export function colliderTrapProbe(collider) {
  const ray = (origin, direction, max = Infinity) => {
    const d = len(direction);
    if (d === 0) return null;
    const dir = [direction[0] / d, direction[1] / d, direction[2] / d];
    const hit = collider.raycastHit(origin, dir, max);
    if (!Number.isFinite(hit?.dist)) return null;
    return {
      distance: hit.dist,
      point: [origin[0] + dir[0] * hit.dist, origin[1] + dir[1] * hit.dist, origin[2] + dir[2] * hit.dist],
      normal: hit.normal ?? null,
      door: hit.key && hit.key.startsWith('door:') ? hit.key.slice(5) : null, // the ActionSystem names a door's bucket door:<id>
    };
  };
  const checkSphere = (center, r) => collider.sphereOverlaps(center, r);
  let filed = null;
  const checkBox = (center, half, frame = null) => {
    filed ??= triangleCells(collider);
    const b = boxBounds(center, half, frame ? { ...IDENTITY, ...frame } : IDENTITY);
    const c = [0, 1, 2].map((k) => (b.min[k] + b.max[k]) / 2), h = [0, 1, 2].map((k) => (b.max[k] - b.min[k]) / 2);
    const stamp = ++filed.stamp;
    for (let gx = Math.floor(b.min[0] / CELL); gx <= Math.floor(b.max[0] / CELL); gx++) {
      for (let gz = Math.floor(b.min[2] / CELL); gz <= Math.floor(b.max[2] / CELL); gz++) {
        for (const i of filed.cells.get(`${gx},${gz}`) ?? []) {
          if (filed.seen[i] === stamp) continue;
          filed.seen[i] = stamp;
          const e = filed.tris[i];
          if (e.lo[0] > b.max[0] || e.hi[0] < b.min[0] || e.lo[1] > b.max[1] || e.hi[1] < b.min[1] || e.lo[2] > b.max[2] || e.hi[2] < b.min[2]) continue;
          if (triBoxOverlap(c, h, e.tri)) return true;
        }
      }
    }
    return false;
  };
  const checkCapsule = (a, b, r) => {
    const feet = a[1] <= b[1] ? a : b;
    const height = Math.abs(b[1] - a[1]) + 2 * r;
    // capsuleContact returns the contact point (truthy array) or null: a non-null answer is an overlap.
    return collider.capsuleContact(feet, height, r, null) != null;
  };
  const linecast = (a, b) => ray(a, sub(b, a), len(sub(b, a))) != null;
  return { ray, checkSphere, checkBox, checkCapsule, linecast, _onlyDungeon: ONLY_DUNGEON };
}
