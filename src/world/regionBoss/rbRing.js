// @ts-check
// REGION BOSSES B3: THE RING - the gate's court floor (world/gate/gateArena.js standCourtPiece: a fan of flagstones
// over a basalt skirt, the rune ring the body never crosses) laid on the terrain at the roster row's pinned pixel, no
// spires and no braziers, so the brain's flat disc law holds exactly: RB_RING_R the floor, RB_REACH_R the rune ring, the
// ring's centre the brain's origin, its door the row's own facing (net/regionBoss/rbLaw.js rbSpotLocal / rbYaw). The
// floor is the collider patch (the court's own way): the terrain under it is walked on as the disc. The model is built
// once; the stand moves its matrix and the collider's copy together.
import { faces } from '../gate/gateModel.js';
import { COURT_ARCHIVE, COURT_FLOOR_RECORD, COURT_RUNE_RECORD, FLOOR_SIDES, FLOOR_SKIRT, FLOOR_TILE_M, RUNE_HALF_W } from '../gate/gateArena.js';
import { GATE_ARCHIVE, GATE_STONE_RECORD, courtArt, gateArt } from '../gate/gateArt.js';
import { trs } from '../mat4.js';
import { RB_RING_R, RB_REACH_R, rbSpotLocal, rbYaw } from '../../net/regionBoss/rbLaw.js';
import { PIXEL_M } from '../../net/gate/gateLaw.js';

/** The collider's bucket for the ring's stone. */
export const RB_RING_BUCKET = 'rb:ring';
/** The rune ring's sides, and the skirt's reach under the floor (the court's own numbers, the floor a little deeper so
 *  a slope under the rim shows stone, never air). */
export const RB_RING_SIDES = 96;
export const RB_SKIRT_M = FLOOR_SKIRT * 2;
/** How far from a ring's centre a player is "near" it - the fight's halo the `in` is said within (m). */
export const RB_NEAR_M = RB_RING_R + 40;

/** A faces() build packed into renderer.createMesh's model shape, sub-meshes by record (the court's packer, by hand -
 *  gateArena keeps its own private). */
function pack(f, byRec) {
  const recs = [...f.byRec.keys()].sort((a, b) => a - b);
  const count = recs.reduce((n, r) => n + f.byRec.get(r).p.length / 3, 0);
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), uvs = new Float32Array(count * 2), indices = new Uint32Array(count);
  const subMeshes = [];
  let v = 0;
  for (const rec of recs) {
    const g = f.byRec.get(rec), n = g.p.length / 3;
    positions.set(g.p, v * 3); normals.set(g.n, v * 3); uvs.set(g.uv, v * 2);
    for (let i = 0; i < n; i++) indices[v + i] = v + i;
    const [textureArchive, textureRecord] = byRec.get(rec);
    subMeshes.push({ textureArchive, textureRecord, startIndex: v, primitiveCount: n / 3 });
    v += n;
  }
  return { positions, normals, uvs, indices, subMeshes };
}

/** THE RING'S MODEL in its own frame (the centre at the origin, the floor's top at y 0): the flagstone fan, the basalt
 *  skirt under its rim, the rune ring at RB_REACH_R a hair over the floor. Pure, made once. */
export function buildRbRingModel() {
  const f = faces();
  const STONE = GATE_STONE_RECORD + 1000;
  const byRec = new Map([[STONE, [GATE_ARCHIVE, GATE_STONE_RECORD]], [COURT_FLOOR_RECORD, [COURT_ARCHIVE, COURT_FLOOR_RECORD]], [COURT_RUNE_RECORD, [COURT_ARCHIVE, COURT_RUNE_RECORD]]]);
  const uv = (p) => [p[0] / FLOOR_TILE_M, p[2] / FLOOR_TILE_M];
  for (let i = 0; i < FLOOR_SIDES; i++) {
    const a0 = (i / FLOOR_SIDES) * Math.PI * 2, a1 = ((i + 1) / FLOOR_SIDES) * Math.PI * 2;
    const c = [0, 0, 0], p0 = [Math.cos(a0) * RB_RING_R, 0, Math.sin(a0) * RB_RING_R], p1 = [Math.cos(a1) * RB_RING_R, 0, Math.sin(a1) * RB_RING_R];
    f.tri(COURT_FLOOR_RECORD, c, p1, p0, uv(c), uv(p1), uv(p0));
    f.quad(STONE, [p0[0], -RB_SKIRT_M, p0[2]], p0, p1, [p1[0], -RB_SKIRT_M, p1[2]], [0, 0], [0, 1], [1, 1], [1, 0]);
  }
  const rr0 = RB_REACH_R - RUNE_HALF_W, rr1 = RB_REACH_R + RUNE_HALF_W, y = 0.02;
  for (let i = 0; i < RB_RING_SIDES; i++) {
    const a0 = (i / RB_RING_SIDES) * Math.PI * 2, a1 = ((i + 1) / RB_RING_SIDES) * Math.PI * 2;
    const u0 = (i / RB_RING_SIDES) * 24, u1 = ((i + 1) / RB_RING_SIDES) * 24;
    f.quad(COURT_RUNE_RECORD, [Math.cos(a0) * rr0, y, Math.sin(a0) * rr0], [Math.cos(a1) * rr0, y, Math.sin(a1) * rr0], [Math.cos(a1) * rr1, y, Math.sin(a1) * rr1], [Math.cos(a0) * rr1, y, Math.sin(a0) * rr1], [u0, 0], [u1, 0], [u1, 1], [u0, 1]);
  }
  return pack(f, byRec);
}
let _model = null;
export const rbRingModel = () => (_model ??= buildRbRingModel());

/**
 * WHERE A ROW'S RING STANDS in the scene: the pixel's corner (`pixelTranslation`) plus the pixel's half and the spot's
 * spread (rbSpotLocal - the brain's rbRingCentre in world metres, in the scene's frame), the floor at the ground's
 * height there sampled ONCE (the brain's world is flat; the floor flattens the walk), the door turned to rbYaw. Pure.
 * @param {{region: number, slot: 'a'|'b', pixel: {x: number, y: number}}} row
 * @param {{pixelTranslation: (px: number, py: number) => ArrayLike<number>, heightAt: (x: number, z: number) => number}} at
 */
export function rbRingTransform(row, { pixelTranslation, heightAt }) {
  const base = pixelTranslation(row.pixel.x, row.pixel.y);
  const [dx, dz] = rbSpotLocal(row.region, row.slot);
  const x = base[0] + PIXEL_M / 2 + dx, z = base[2] + PIXEL_M / 2 + dz;
  const y = heightAt(x, z);
  return { origin: [x, Number.isFinite(y) ? y : base[1], z], yaw: rbYaw(row.region, row.slot) };
}
/** The ring's frame from the scene's: metres about its centre (the brain's, unrotated - the relay subtracts the centre). */
export const rbToRing = (origin, x, z) => [x - origin[0], z - origin[2]];
export const rbToScene = (origin, x, z) => [origin[0] + x, origin[2] + z];

/**
 * The ring stood in the world: `stand(row)` lays it at its pixel (or takes it up for null), `draw()` in the host's
 * world pass, `origin()` the brain's origin in the scene.
 * @param {{ renderer?: any, collider?: () => any, pixelTranslation: (px: number, py: number) => ArrayLike<number>, heightAt: (x: number, z: number) => number }} deps
 */
export function createRbRing({ renderer = null, collider = () => null, pixelTranslation, heightAt }) {
  let mesh = null, meshTried = false, place = null, key = '', mat = null, colliderKey = '';
  function ensureMesh() {
    if (mesh || meshTried || !renderer?.createMesh) return;
    meshTried = true;
    try {
      const art = [...courtArt().map(([rec, a]) => /** @type {const} */ ([COURT_ARCHIVE, rec, a])), ...gateArt().filter(([rec]) => rec === GATE_STONE_RECORD).map(([rec, a]) => /** @type {const} */ ([GATE_ARCHIVE, rec, a]))];
      for (const [archive, rec, a] of art) {
        renderer.uploadTexture?.(archive, rec, a.albedo);
        renderer.uploadEmissionTexture?.(archive, rec, a.emission, { white: true });
      }
      mesh = renderer.createMesh(rbRingModel());
    } catch (e) { console.warn('[rboss] the ring would not build', e?.message ?? e); mesh = null; }
  }
  function standCollider() {
    const col = collider();
    if (!col?.addMesh) return;
    const want = place ? key : '';
    if (want === colliderKey) return;
    col.removeBucket?.(RB_RING_BUCKET);
    colliderKey = want;
    if (!place) return;
    const m = rbRingModel();
    col.addMesh(RB_RING_BUCKET, m.positions, m.indices, mat);
  }
  return {
    stand(row) {
      if (!row) { if (place) { place = null; key = ''; mat = null; standCollider(); } return null; }
      const k = `${row.region}:${row.slot}`;
      if (k !== key) {
        key = k;
        place = rbRingTransform(row, { pixelTranslation, heightAt });
        mat = trs(place.origin[0], place.origin[1], place.origin[2], 0, (place.yaw * 180) / Math.PI, 0);
        standCollider();
      }
      return place;
    },
    /** The stone, in the host's world pass. */
    draw(r = renderer) {
      if (!place) return 0;
      ensureMesh();
      if (!mesh || !r?.drawMesh) return 0;
      r.drawMesh(mesh, mat, null);
      return 1;
    },
    place: () => place,
    origin: () => place?.origin ?? null,
    leave() { this.stand(null); },
  };
}
