// @ts-check
// The third-person body's foot lock (FEEL-GUIDE 5.3, the For Honor heuristic): a stride played at a clamped rate, a turn
// on the spot or a stair taken mid-step slides the clip's planted foot, so the foot is held where it landed until its toe
// leaves, the leg bent to it by the climb rig's own two-bone solve - the seat and the saddle's, never a second solver.
import { animTune } from './animFeel.js';
import { applyClimbRig, climbBones, climbRequestToRig } from './climbRig.js';
import { GRAPH_ROOT } from '../formats/morrowind/mwSkin.js';
import { sourceVelocityOf } from '../formats/morrowind/mwFirstPerson.js';

const SIDES = /** @type {const} */ (['L', 'R']);

/** Each foot's last clip ankle (rig), its plant (world) and the plant's weight. */
export function createFootLock() {
  return { L: { prev: null, plant: null, w: 0 }, R: { prev: null, plant: null, w: 0 }, feet: null, clock: null };
}

/** The rig way (x right, y forward) a movement clip's root travels, off its base name; a turn travels nowhere.
 *  @param {string|null|undefined} base */
export function strideWay(base) {
  const b = String(base ?? '');
  if (b.endsWith('forward')) return [0, 1];
  if (b.endsWith('back')) return [0, -1];
  if (b.startsWith('turn')) return null;
  if (b.endsWith('left')) return [-1, 0];
  if (b.endsWith('right')) return [1, 0];
  return null;
}

/** A rig point (Morrowind units, x right, y forward, z up) in the world, drawThird's model: climbRequestToRig inverted.
 *  @param {number[]} q @param {{feet: number[], yaw: number, unitsPerMetre: number, weight?: number, height?: number}} f */
export function rigToWorld(q, { feet, yaw, unitsPerMetre, weight = 1, height = 1 }) {
  const x = (q[0] * weight) / unitsPerMetre, y = (q[1] * weight) / unitsPerMetre, z = (q[2] * height) / unitsPerMetre;
  return [feet[0] + Math.cos(yaw) * x + Math.sin(yaw) * y, feet[1] + z, feet[2] - Math.sin(yaw) * x + Math.cos(yaw) * y];
}

/** climbRequestToRig's point mapping. @param {number[]} p @param {{feet: number[], yaw: number, unitsPerMetre: number, weight?: number, height?: number}} f */
export function worldToRig(p, { feet, yaw, unitsPerMetre, weight = 1, height = 1 }) {
  const v = [p[0] - feet[0], p[1] - feet[1], p[2] - feet[2]];
  return [((v[0] * Math.cos(yaw) - v[2] * Math.sin(yaw)) * unitsPerMetre) / weight,
    ((v[0] * Math.sin(yaw) + v[2] * Math.cos(yaw)) * unitsPerMetre) / weight, (v[1] * unitsPerMetre) / height];
}

/** One step, pure: each foot's world target and weight, or null. `clip` the ankles as posed (rig), `way`/`clipSpeed`
 *  the stride's root travel at its played rate (rig units a second), `reach` each leg's length (rig), `clock` seconds. */
export function stepFootLock(lock, { frame, clip, way = null, clipSpeed = 0, reach, active, clock }) {
  const out = { L: null, R: null };
  const dt = lock.clock == null ? 0 : clock - lock.clock;
  lock.clock = clock;
  if (!(animTune('feel.anim.FOOT_LOCK.on') > 0)) { dropFootLock(lock); return out; }
  const U = frame.unitsPerMetre, wgt = frame.weight ?? 1, hgt = frame.height ?? 1;
  const vel = animTune('feel.anim.FOOT_LOCK.vel'), speedX = animTune('feel.anim.FOOT_LOCK.speed'), rel = animTune('feel.anim.FOOT_LOCK.release');
  const bodySpeed = dt > 0 && lock.feet ? Math.hypot(frame.feet[0] - lock.feet[0], frame.feet[2] - lock.feet[2]) / dt : Infinity;
  // a body slower than a planted foot may slip counts as standing, or a turn on the spot (a stride of no travel) never holds
  const steady = active && bodySpeed <= speedX * ((Math.abs(clipSpeed) * wgt) / U) + vel;
  for (const s of SIDES) {
    const st = lock[s], q = clip[s];
    if (!q) { st.prev = null; st.plant = null; st.w = 0; continue; }
    let footSpeed = Infinity;
    if (dt > 0 && st.prev) {
      // against the clip's own ground: its root travel was taken out of the pose, so a planted ankle runs back by it
      const tx = way ? way[0] * clipSpeed : 0, ty = way ? way[1] * clipSpeed : 0;
      const d = [(q[0] - st.prev[0]) / dt + tx, (q[1] - st.prev[1]) / dt + ty, (q[2] - st.prev[2]) / dt];
      footSpeed = Math.hypot((d[0] * wgt) / U, (d[1] * wgt) / U, (d[2] * hgt) / U);
    }
    st.prev = q.slice();
    const here = rigToWorld(q, frame);
    if (steady && footSpeed < vel) {
      // planted again while the last plant eases out: it lands where it is drawn, not where the clip has it
      st.plant = st.plant && st.w < 1 ? here.map((x, i) => x + (st.plant[i] - x) * st.w) : (st.plant ?? here);
      st.w = 1;
    } else if (st.plant) {
      st.w = rel > 0 ? Math.max(0, st.w - dt / rel) : 0;
      if (st.w === 0) st.plant = null;
    }
    if (st.plant) {
      const p = worldToRig(st.plant, frame);
      // a plant the leg cannot reach any more (a carried or moved body): let go at once rather than drag the leg to it
      if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > (reach[s] ?? 0)) { st.plant = null; st.w = 0; }
    }
    if (st.plant) out[s] = { at: st.plant.slice(), w: st.w };
  }
  lock.feet = frame.feet.slice();
  return out;
}

/** Every plant dropped at once, no ease. */
export function dropFootLock(lock) {
  for (const s of SIDES) { lock[s].prev = null; lock[s].plant = null; lock[s].w = 0; }
  lock.feet = null;
}

const strideSpeeds = new WeakMap();   // source -> Map(group -> rig units a second): the key walk is too long for a frame
function strideSpeedOf(source, group) {
  if (!source || !group) return 0;
  let m = strideSpeeds.get(source);
  if (!m) { m = new Map(); strideSpeeds.set(source, m); }
  if (!m.has(group)) m.set(group, sourceVelocityOf(source, group));
  return m.get(group);
}

/** The pass between the pose and the upload: the posed ankles read, the lock stepped, each held leg solved onto its plant
 *  by applyClimbRig, the matrices re-read. A CPU skin has placed its vertices already and a climb, seat or saddle owns
 *  the legs (climbFit), so neither is touched. `stride` = { base, source, group, rate } of the clip the legs play. */
export function stepThirdFeet(assembly, lock, { cam, race, clock, stride = null, unitsPerMetre }) {
  const sk = assembly?.skeleton, fns = assembly?.fns;
  const feet = cam && (cam.bodyFeet ?? cam.feet ?? cam.pos);
  if (assembly?.climbFit || !sk || !fns || !assembly.pose || !assembly.mats || assembly.cpuSkinned || !feet) { dropFootLock(lock); return null; }
  const bones = climbBones(sk);
  if (!bones) return null;
  const mats = assembly.mats, at = (ref) => (ref == null ? null : mats.get(ref)?.t ?? null);
  const legOf = (limb) => {
    const H = at(limb.thigh), K = at(limb.calf), A = at(limb.foot);
    return H && K && A ? Math.hypot(K[0] - H[0], K[1] - H[1], K[2] - H[2]) + Math.hypot(A[0] - K[0], A[1] - K[1], A[2] - K[2]) : 0;
  };
  const frame = { feet, yaw: cam.bodyYaw ?? cam.yaw ?? 0, unitsPerMetre, weight: race?.weight ?? 1, height: race?.height ?? 1 };
  const mv = cam.move;
  const grounded = !mv || (mv.grounded !== false && !mv.swimming && !mv.levitating);
  const out = stepFootLock(lock, {
    frame,
    clip: { L: at(bones.L.foot), R: at(bones.R.foot) },
    way: stride ? strideWay(stride.base) : null,
    clipSpeed: stride ? strideSpeedOf(stride.source, stride.group) * (stride.rate ?? 1) : 0,
    reach: { L: legOf(bones.L), R: legOf(bones.R) },
    active: !!stride && grounded,
    clock,
  });
  if (!out.L && !out.R) return null;
  const req = climbRequestToRig({ w: 1, feet: out }, frame);
  if (!req) return null;
  applyClimbRig(sk, assembly.pose, GRAPH_ROOT, fns.skelMats, req);
  assembly.mats = fns.skelMats(sk, assembly.pose, GRAPH_ROOT);
  return out;
}
