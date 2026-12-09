// Each trap's parts are uploaded once and stood in the dungeon's dynamic draws only while they show. Pictures are
// read off the level's own static models beside each trap, keyed like its sub-meshes, so the texture remap dresses a
// plate as it dresses the floor under it.
import { trapFixture, partShown, placeParts, fixtureMatrix, fixturePictures, applyPartEvent, stepTweens } from './fixtures.js';
import { boxShape, quadShape, cylinderShape, sphereShape, spikeBedShape, spikeHolesShape, bladeShape, ceilingSpikesShape, netGridShape } from './fixtureShapes.js';

const SHAPES = Object.freeze({ box: boxShape, quad: quadShape, cyl: cylinderShape, sphere: sphereShape, spikes: spikeBedShape, holes: spikeHolesShape, blade: bladeShape });
// Only the level's models within this reach of a trap are read for pictures: the farthest ray asks 9 m from a spot.
const PICTURE_REACH = 10;

export function shapeGeometry(key, trap) {
  if (SHAPES[key]) return SHAPES[key]();
  if (key.startsWith('spikeGrid:')) { const [, hx, hz] = key.split(':'); return ceilingSpikesShape(Number(hx), Number(hz)); }
  if (key === 'net') return netGridShape(trap.verts);
  return null;
}

export function pictureModel(g, picture) {
  return {
    positions: Float32Array.from(g.positions), normals: Float32Array.from(g.normals), uvs: Float32Array.from(g.uvs), indices: Uint32Array.from(g.indices),
    subMeshes: [{ startIndex: 0, primitiveCount: g.indices.length / 3, textureArchive: picture.archive, textureRecord: picture.record }],
  };
}

const rayTri = (o, d, a, b, c) => {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
  const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
  if (Math.abs(det) < 1e-12) return Infinity;
  const inv = 1 / det, s = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
  const u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) * inv;
  if (u < 0 || u > 1) return Infinity;
  const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
  const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) * inv;
  if (v < 0 || u + v > 1) return Infinity;
  const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv;
  return t > 1e-5 ? t : Infinity;
};
const xf = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

export function pictureProbe(drawList, automapEntries, spots) {
  const rows = new Map(automapEntries.map((r) => [r.key, r]));
  const near = (aabb) => spots.some((p) => p[0] > aabb.min[0] - PICTURE_REACH && p[0] < aabb.max[0] + PICTURE_REACH && p[1] > aabb.min[1] - PICTURE_REACH && p[1] < aabb.max[1] + PICTURE_REACH && p[2] > aabb.min[2] - PICTURE_REACH && p[2] < aabb.max[2] + PICTURE_REACH);
  const tris = [];
  for (const e of drawList) {
    const row = rows.get(e.key);
    if (!row?.positions || !row.indices || !e.aabb || !near(e.aabb) || !e.mesh?.subMeshes) continue;
    const P = row.positions, I = row.indices, m = e.matrix;
    for (const sm of e.mesh.subMeshes) {
      const material = { archive: sm.textureArchive, record: sm.textureRecord };
      for (let i = sm.startIndex; i < sm.startIndex + sm.primitiveCount * 3; i += 3) {
        const v = [I[i], I[i + 1], I[i + 2]].map((k) => xf(m, P[k * 3], P[k * 3 + 1], P[k * 3 + 2]));
        tris.push({ v, material, lo: [0, 1, 2].map((a) => Math.min(v[0][a], v[1][a], v[2][a])), hi: [0, 1, 2].map((a) => Math.max(v[0][a], v[1][a], v[2][a])) });
      }
    }
  }
  const ray = (origin, dir, max) => {
    const end = [0, 1, 2].map((a) => origin[a] + dir[a] * max);
    const lo = [0, 1, 2].map((a) => Math.min(origin[a], end[a])), hi = [0, 1, 2].map((a) => Math.max(origin[a], end[a]));
    let best = null;
    for (const t of tris) {
      if (t.hi[0] < lo[0] || t.lo[0] > hi[0] || t.hi[1] < lo[1] || t.lo[1] > hi[1] || t.hi[2] < lo[2] || t.lo[2] > hi[2]) continue;
      const d = rayTri(origin, dir, ...t.v);
      if (d > max || (best && d >= best.distance)) continue;
      const [a, b, c] = t.v, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1;
      best = { distance: d, point: [0, 1, 2].map((k) => origin[k] + dir[k] * d), normal: n.map((x) => x / l), material: t.material };
    }
    return best;
  };
  return { ray, triangles: tris.length };
}

export function createTrapFixtures({ renderer, dynamicDraws, ray, traps }) {
  const meshes = new Map(), owned = [];
  const meshFor = (key, trap, picture) => {
    if (key === 'net') { const g = renderer.createMesh(pictureModel(shapeGeometry('net', trap), picture)); owned.push(g); return g; }
    const id = `${key}|${picture.archive}_${picture.record}`;
    if (!meshes.has(id)) { const g = renderer.createMesh(pictureModel(shapeGeometry(key, trap), picture)); meshes.set(id, g); owned.push(g); }
    return meshes.get(id);
  };
  const fixtures = traps.map((trap) => {
    const fix = trapFixture(trap);
    fix.pictures = fixturePictures(trap, ray);
    fix.entries = fix.parts.map((p) => {
      const picture = fix.pictures[p.cls];
      const key = typeof p.shape === 'function' ? p.shape(trap) : p.shape;
      return picture ? { part: p, key, draw: { gpu: meshFor(key, trap, picture), object: { matrix: new Float32Array(16) }, trapPart: `${trap.seed}:${p.name}` }, listed: false } : { part: p, key, draw: null, listed: false };
    });
    fix.sign = '';
    fix.dirty = true;
    return fix;
  });
  const bySeed = new Map();
  for (const f of fixtures) { if (!bySeed.has(f.seed)) bySeed.set(f.seed, []); bySeed.get(f.seed).push(f); }

  const list = (entry, on) => {
    if (on === entry.listed || !entry.draw) return;
    if (on) dynamicDraws.push(entry.draw);
    else { const i = dynamicDraws.indexOf(entry.draw); if (i >= 0) dynamicDraws.splice(i, 1); }
    entry.listed = on;
  };
  const sync = (fix) => {
    const t = fix.trap, sign = `${!!t.detected}|${!!t.disarmed}|${t.state ?? ''}|${!!t.dropped}|${!!t.shut}`;
    if (!fix.dirty && sign === fix.sign && !fix.state.tweens.length) return;
    fix.sign = sign; fix.dirty = false;
    const placed = placeParts(fix);
    fix.entries.forEach((e, i) => {
      const on = partShown(fix, e.part);
      if (on && e.draw) fixtureMatrix(placed[i], e.draw.object.matrix);
      list(e, on);
    });
  };
  for (const f of fixtures) sync(f);

  return {
    fixtures,
    frame(ev, dt) {
      for (const e of ev?.parts ?? []) {
        for (const fix of bySeed.get(e.trap) ?? []) {
          applyPartEvent(fix, e);
          fix.dirty = true;
          if (e.net != null) for (const en of fix.entries) if (en.key === 'net' && en.draw) { const g = shapeGeometry('net', fix.trap); renderer.updateMeshVertices(en.draw.gpu, Float32Array.from(g.positions), Float32Array.from(g.normals)); }
        }
      }
      for (const fix of fixtures) { if (fix.state.tweens.length) { stepTweens(fix, dt); fix.dirty = true; } sync(fix); }
    },
    report: () => fixtures.map((f) => ({ kind: f.kind, seed: f.seed, parts: f.entries.length, drawn: f.entries.filter((e) => e.listed).length, seen: f.entries.filter((e) => e.listed).map((e) => [...e.draw.object.matrix.slice(12, 15)]) })),
    clear() {
      for (const f of fixtures) for (const e of f.entries) list(e, false);
      for (const g of owned) renderer.destroyMesh(g);
      owned.length = 0; meshes.clear();
    },
  };
}
