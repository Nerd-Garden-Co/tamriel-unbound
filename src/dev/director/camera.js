// Virtual cameras are data (Cinemachine's rule): the director writes the one live rig into the host's cam each frame.
// In play mode the motor owns the eye every frame, so a free rig is refused there; a follow rig is the body's own eye and is accepted.
// is accepted as that. The old shot door's __pose/__poseAbs/__look/__move stay as plain commands.
// A rig may be `rel`: its points are [side, up, forward] metres from the boot origin, since a project cannot know the ground.
// `clear` keeps the eye that many metres above heightAt every frame, so a dolly path never sinks under a hill.

import { setValue } from '../../systems/settings/settings.js';
import { fieldOfView, FOV_MIN, FOV_MAX } from '../../ui/viewSettings.js';
import { fpArm } from '../../combat/fpArm.js';
import { mwViewTogglePerspective, mwViewCanTogglePerspective } from '../../player/mwView.js';
import { fail } from './errors.js';
import { wrapAngle } from '../../world/mat4.js';

/** A rig's orbit height over its target's feet when the rig names none (metres - a head's height). */
export const ORBIT_HEIGHT_M = 1.6;
/** A dolly's duration when the rig names none (frames). */
export const DOLLY_FRAMES = 60;

const ease = (curve, t) => {
  if (curve === 'cut') return t >= 1 ? 1 : 0;
  if (curve === 'in') return t * t;
  if (curve === 'out') return 1 - (1 - t) * (1 - t);
  if (curve === 'inout') return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  return t;
};
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * t;   // the shortest way round, in one step (no hand-rolled wrap)
const lookFrom = (pos, at) => { const dx = at[0] - pos[0], dy = at[1] - pos[1], dz = at[2] - pos[2]; return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };

export function createCamera(ctx) {
  const h = ctx.host;
  const rigs = new Map();
  let live = null, liveSince = 0, blend = null;
  const groundAt = (x, z) => { const g = typeof h.heightAt === 'function' ? h.heightAt(x, z) : null; return Number.isFinite(g) ? g : null; };
  // The boot origin is read once, at the first rig: a rig re-sent by a timeline must not drift with the camera it moves.
  let origin0 = null;
  const origin = () => {
    if (!origin0) { followOrigin(); const e = h.cam.pos, g = groundAt(e[0], e[2]); origin0 = { pos: [e[0], g ?? e[1], e[2]], yaw: h.cam.yaw, grounded: g != null }; }
    return origin0;
  };
  // a look-at actor that is gone (never stood, despawned) must not end a shot on its first tick: the rig looks at the
  // boot origin instead, said once per rig
  const missing = new Set();
  const relPoint = (p) => { const o = origin(), s = Math.sin(o.yaw), c = Math.cos(o.yaw); return [o.pos[0] + c * p[0] + s * p[2], o.pos[1] + p[1], o.pos[2] - s * p[0] + c * p[2]]; };
  const point = (rig, p) => { const sp = rig.attach ? shipPose(rig.attach) : null; if (sp) return hullPoint(sp, p); if (rig.attach && !missing.has(`${rig.id}:attach`)) { missing.add(`${rig.id}:attach`); console.warn(`[director] rig ${rig.id}: ${rig.attach} is not afloat - the points stand on the boot origin`); } return rig.rel || rig.attach ? relPoint(p) : [...p]; };
  // A hull is a moving origin: `ship:<id>` aims at the hull, and `attach: 'ship:<id>'` lays the rig's points on it.
  // The points are [side, up, forward] metres on the hull, turned by her heading each frame.
  const shipPose = (ref) => (typeof ref === 'string' && ref.startsWith('ship:') ? (ctx.naval?.poseOf?.(ref.slice(5)) ?? null) : null);
  const hullPoint = (pose, p) => { const s = Math.sin(pose.yaw), c = Math.cos(pose.yaw); return [pose.pos[0] + c * p[0] + s * p[2], pose.pos[1] + p[1], pose.pos[2] - s * p[0] + c * p[2]]; };
  const targetPos = (rig, t) => {
    if (Array.isArray(t)) return point(rig, t);
    const sp = shipPose(t);
    if (sp) return [sp.pos[0], sp.pos[1] + (rig.height ?? ORBIT_HEIGHT_M), sp.pos[2]];
    try { return ctx.actor.posOf(t ?? 'player'); } catch (e) {
      if (!missing.has(rig.id)) { missing.add(rig.id); console.warn(`[director] rig ${rig.id}: ${e?.message ?? e} - looking at the origin`); }
      return [...origin().pos];
    }
  };
  const evaluate = (rig, k) => {
    const hull = rig.attach ? shipPose(rig.attach) : null;
    let pos = rig.pos ? point(rig, rig.pos) : [...h.cam.pos], yaw = (rig.yaw ?? (rig.rel || hull ? 0 : h.cam.yaw)) + (hull ? hull.yaw : rig.rel ? origin().yaw : 0), pitch = rig.pitch ?? h.cam.pitch;
    const aim = (at) => { const l = lookFrom(pos, at); yaw = l.yaw; pitch = l.pitch; };
    if (rig.kind === 'orbit') {
      const c = targetPos(rig, rig.target); c[1] += rig.height ?? ORBIT_HEIGHT_M;
      const a = (rig.yaw0 ?? 0) + (rig.rate ?? 0) * k + (rig.rel ? origin().yaw : 0), d = rig.dist ?? 4;
      pos = [c[0] + Math.sin(a) * d, c[1] + (rig.rise ?? 0), c[2] + Math.cos(a) * d];
      aim(c);
    } else if (rig.kind === 'dolly') {
      const t = ease(rig.curve ?? 'inout', Math.min(1, k / (rig.frames ?? DOLLY_FRAMES)));
      const from = point(rig, rig.from), to = point(rig, rig.to);
      pos = [0, 1, 2].map((i) => lerp(from[i], to[i], t));
      if (rig.target != null) aim(targetPos(rig, rig.target));
    } else if (rig.kind === 'follow') {
      const c = targetPos(rig, rig.target), o = rig.offset ?? [0, ORBIT_HEIGHT_M, -3];
      pos = [c[0] + o[0], c[1] + o[1], c[2] + o[2]];
      aim([c[0], c[1] + (rig.height ?? ORBIT_HEIGHT_M), c[2]]);
    } else if (rig.kind === 'lookAt') {
      aim(targetPos(rig, rig.target));
    } else if (rig.kind === 'handheld') {
      if (rig.target != null) aim(targetPos(rig, rig.target));
    }
    if (rig.amp) { const w = 2 * Math.PI * (rig.freq ?? 0.02) * k + (rig.seed ?? 0); yaw += rig.amp * Math.sin(w); pitch += rig.amp * 0.6 * Math.cos(w * 1.37); }
    if (rig.clear != null) { const g = groundAt(pos[0], pos[2]); if (g != null && pos[1] < g + rig.clear) pos = [pos[0], g + rig.clear, pos[2]]; }
    return { pos, yaw, pitch };
  };
  const apply = (p) => { h.cam.pos = [...p.pos]; h.cam.yaw = p.yaw; h.cam.pitch = p.pitch; h.lookFilter?.settle?.(); };
  const motorOwned = (id) => h.walkMode && rigs.get(id)?.kind === 'follow';
  // The world host is a floating origin: on a pixel crossing (or 500 m of height) it shifts the camera, the foes, the
  // sky - everything but these rigs - by one offset it accumulates in state.compensation. A rig that kept its scene
  // numbers would drag the eye 819 m back to where the old numbers now fall, so every stored point follows the delta.
  let comp = null;
  const followOrigin = () => {
    const c = h.state?.compensation;
    if (!c) return;
    if (!comp) { comp = [...c]; return; }
    const d = [c[0] - comp[0], c[1] - comp[1], c[2] - comp[2]];
    if (!d[0] && !d[1] && !d[2]) return;
    comp = [...c];
    const shift = (pt) => { pt[0] += d[0]; pt[1] += d[1]; pt[2] += d[2]; };
    if (origin0) shift(origin0.pos);
    for (const rg of rigs.values()) {
      if (rg.rel) continue;
      for (const k of ['pos', 'from', 'to', 'target']) if (Array.isArray(rg[k])) shift(rg[k]);
    }
  };
  const tick = (frame) => {
    followOrigin();
    if (blend) {
      const t = ease(blend.curve, Math.min(1, blend.k / blend.frames));
      const a = evaluate(rigs.get(blend.from), frame - blend.fromSince), b = evaluate(rigs.get(blend.to), frame - blend.toSince);
      apply({ pos: [0, 1, 2].map((i) => lerp(a.pos[i], b.pos[i], t)), yaw: lerpAngle(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t) });
      blend.k++;
      if (blend.k > blend.frames) { live = blend.to; liveSince = blend.toSince; blend = null; }
      return;
    }
    if (live && rigs.has(live) && !motorOwned(live)) apply(evaluate(rigs.get(live), frame - liveSince));
  };
  ctx.clock.onFoot(tick);
  const needFly = () => { if (h.walkMode) fail('E_STATE', 'the motor owns the eye in play mode', { fix: 'boot without &play (fly mode) for virtual rigs, or camera.mode third for the body\'s own camera' }); };
  const pose = (x, y, z, yaw, pitch) => { if (h.walkMode) h.spawnPlayer(x, y, z); else h.cam.pos = [x, y, z]; h.cam.yaw = yaw; h.cam.pitch = pitch; h.lookFilter?.settle?.(); };
  const third = () => !!fpArm.thirdActive?.();
  const state = () => ({ pos: [...h.cam.pos], yaw: h.cam.yaw, pitch: h.cam.pitch, fov: fieldOfView() * 180 / Math.PI, rig: live, blend: blend ? { from: blend.from, to: blend.to, k: blend.k, frames: blend.frames } : null, mode: h.walkMode ? (third() ? 'third' : 'first') : 'free', origin: origin0 ? { ...origin0, pos: [...origin0.pos] } : null });
  return {
    state,
    origin,
    commands: {
      'camera.state': () => state(),
      'camera.pose': ({ pos, yaw, pitch }) => { pose(pos[0], pos[1], pos[2], yaw, pitch); return { ok: true }; },
      'camera.poseAbs': ({ pixel, pos, yaw, pitch }) => {
        if (!h.state?.pixelTranslation) fail('E_HOST', 'no map pixels here', { fix: 'session.load world' });
        const t = h.state.pixelTranslation(pixel[0], pixel[1]);
        pose(t[0] + pos[0], t[1] + pos[1], t[2] + pos[2], yaw, pitch);
        return { ok: true };
      },
      'camera.look': ({ yaw, pitch }) => { h.cam.yaw = yaw; h.cam.pitch = pitch; h.lookFilter?.settle?.(); return { ok: true }; },
      'camera.move': ({ by }) => { h.cam.pos[0] += by[0]; h.cam.pos[1] += by[1]; h.cam.pos[2] += by[2]; return { ok: true }; },
      'camera.rig': (rig) => {
        if (rig.kind === 'dolly' && !(rig.from && rig.to)) fail('E_PARAMS', 'a dolly needs from and to');
        if ((rig.kind === 'orbit' || rig.kind === 'follow' || rig.kind === 'lookAt') && rig.target == null) rig.target = 'player';
        if (rig.rel) origin();
        rigs.set(rig.id, { ...(rigs.get(rig.id) ?? {}), ...rig });
        if (live === rig.id) tick(ctx.clock.frame());
        return { id: rig.id, rigs: rigs.size, origin: rig.rel ? { ...origin0, pos: [...origin0.pos] } : null };
      },
      'camera.rigs': () => ({ rigs: [...rigs.values()], active: live }),
      'camera.active': ({ id }) => {
        if (id === null) { live = null; blend = null; return { active: null }; }
        if (!rigs.has(id)) fail('E_RANGE', `no rig ${id}`, { fix: 'camera.rig it first' });
        if (!motorOwned(id)) needFly();
        live = id; liveSince = ctx.clock.frame(); blend = null;
        tick(ctx.clock.frame());
        return { active: live, motor: motorOwned(id) };
      },
      'camera.blend': ({ from, to, frames, curve }) => {
        if (!rigs.has(from) || !rigs.has(to)) fail('E_RANGE', 'both rigs must exist', { fix: 'camera.rig them first' });
        needFly();
        const now = ctx.clock.frame();
        blend = { from, to, frames, curve, k: 0, fromSince: live === from ? liveSince : now, toSince: now };
        tick(now);
        return { ok: true };
      },
      'camera.lens': ({ fov }) => { setValue('Video', 'FieldOfView', Math.max(FOV_MIN, Math.min(FOV_MAX, Math.round(fov)))); return { fov: fieldOfView() * 180 / Math.PI }; },
      'camera.mode': ({ mode }) => {
        if (mode !== 'query' && (mode === 'third') !== third()) {
          if (!mwViewCanTogglePerspective()) fail('E_UNSUPPORTED', 'no body can turn the view here', { fix: 'session.body reports canThird; the Morrowind data must be installed and play mode on' });
          mwViewTogglePerspective();
        }
        return { mode: h.walkMode ? (third() ? 'third' : 'first') : 'free', canThird: !!fpArm.canThirdPerson?.() };
      },
      'camera.clear': () => { rigs.clear(); live = null; blend = null; return { ok: true }; },
    },
  };
}
