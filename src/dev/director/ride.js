// A ride poses its riders at every frame foot through the same feet and yaw the pool's AI writes.
// Hold the pool with clock.still first, or it walks the riders back.
// Without the host's setMountOffers seam the riders are still posed, so a fake host proves everything but the draw.
// The 3D horse needs the Morrowind body rig; without it the rider stays at ground height and the offer draws nothing (said in actor.mounts).

import { clockHeld, fixedDt } from '../../systems/directorClock.js';
import { mwViewHorseRig } from '../../player/mwView.js';
import { fail } from './errors.js';
import { newRide, rideStep, ridePose, toScene, formation, speedMs, SEAT_LIFT_M, GAITS } from './rideLaw.js';

/** The frame's seconds when the clock is wall time (the fixed clock says its own). */
export const FREE_DT_S = 1 / 60;

export function createRide(ctx) {
  const h = ctx.host;
  const rides = new Map();    // actor id -> ride state
  const mounts = new Map();   // actor id -> { seed, look, lift }
  const rigOn = () => (typeof h.horseRigOn === 'function' ? !!h.horseRigOn() : !!mwViewHorseRig());
  const groundAt = (x, z) => { const g = typeof h.heightAt === 'function' ? h.heightAt(x, z) : null; return Number.isFinite(g) ? g : null; };
  const resolve = (id) => (id === 'player' ? 'player' : ctx.actor.idOf(ctx.actor.find(id)));
  const feetOf = (id) => (id === 'player' ? ctx.actor.playerFeet() : [...ctx.actor.find(id).ai.feet]);
  const yawOf = (id) => (id === 'player' ? h.cam.yaw : (ctx.actor.find(id).ai?.yaw ?? 0));
  const place = (id, feet, yaw) => {
    if (id === 'player') { h.spawnPlayer(feet[0], feet[1], feet[2]); h.cam.yaw = yaw; h.lookFilter?.settle?.(); return; }
    const f = ctx.actor.find(id);
    if (!f.ai) return;
    f.ai.feet[0] = feet[0]; f.ai.feet[1] = feet[1]; f.ai.feet[2] = feet[2]; f.ai.yaw = yaw;
    f.ai.detected = false;   // a rider in a staged pack never turns on the camera's player
    f.allied = true;
  };
  // the lift stands only once it was applied (the rig up at the mount): a rig that comes up later never drops a rider
  const lift = (id) => (mounts.get(id)?.lifted ? mounts.get(id).lift : 0);
  const origin = () => ctx.camera.origin();
  const dt = () => (clockHeld() ? fixedDt() : FREE_DT_S);
  const tick = () => {
    const d = dt();
    for (const [id, r] of rides) {
      if (r.done) continue;
      const next = rideStep(r, d);
      rides.set(id, next);
      const pose = ridePose(next);
      const o = origin();
      const flat = toScene(o, pose.p);
      const g = groundAt(flat[0], flat[2]);
      place(id, [flat[0], (g ?? o.pos[1]) + lift(id), flat[2]], pose.heading + o.yaw);
    }
  };
  ctx.clock.onFoot(tick);
  /** What the keeper is offered this frame: every mount at its rider's feet (the lift taken off), its heading, moving at its ride's pace. */
  const offers = () => {
    const out = [];
    for (const [id, m] of mounts) {
      if (id === 'player') continue;
      let feet, yaw;
      try { feet = feetOf(id); yaw = yawOf(id); } catch { continue; }   // a rider gone (despawned, dead) offers nothing
      const r = rides.get(id);
      out.push({ key: `mount:${id}`, feet: [feet[0], feet[1] - lift(id), feet[2]], yaw, look: m.look, seed: m.seed, speed: r && !r.done ? speedMs(r.gait, r.share, r.kmh) : 0 });
    }
    return out;
  };
  const seam = () => { if (typeof h.setMountOffers === 'function') h.setMountOffers(mounts.size ? offers : null); };
  const rideState = (id, r) => { const p = ridePose(r); return { id, m: Math.round(r.m * 100) / 100, done: r.done, gait: r.gait, share: r.share, leg: p.leg, heading: Math.round(p.heading * 1000) / 1000, mounted: mounts.has(id) }; };
  const commands = {
    'actor.ride': ({ ids, id, legs, gait, share, kmh, startM, loop, pack, offsets }) => {
      const list = ids ?? (id != null ? [id] : []);
      if (!list.length) fail('E_PARAMS', 'name id or ids', { fix: 'ids: the riders as actor.list names them (labels as spawned)' });
      if (!GAITS.includes(gait)) fail('E_PARAMS', `no gait ${gait}`, { fix: `one of ${GAITS.join(', ')}` });
      if (list.includes('player') && !h.walkMode) fail('E_STATE', 'the player rides in play mode only (the follow rig is the saddle\'s eye)', { fix: 'boot with &play for the own rider, or ride a standin' });
      const places = offsets ?? formation(list.length, pack ?? {});
      const out = [];
      list.forEach((who, i) => {
        const key = resolve(who);
        const r = newRide({ legs, gait, share: share ?? 1, kmh: kmh ?? null, offset: places[i] ?? [0, 0], startM: startM ?? 0, loop: !!loop });
        rides.set(key, r);
        out.push(rideState(key, r));
      });
      seam();
      return { rides: out, metres: legsTotal(legs) };
    },
    'actor.rides': () => ({ rides: [...rides].map(([id, r]) => rideState(id, r)), dtS: dt() }),
    'actor.rideStop': ({ id }) => { const key = resolve(id); const had = rides.delete(key); seam(); return { id: key, stopped: had }; },
    'actor.mount': ({ id, seed, look, lift: l }) => {
      const key = resolve(id);
      // The saddle picture and the first-person horse belong to the mount rig; the transport seam is world.js setTransportModeHere.
      if (key === 'player') {
        if (typeof h.setTransportMode !== 'function') fail('E_HOST', 'no transport seam on this host', { fix: 'hostApi.setTransportMode (world.js setTransportModeHere) is a WIRE line; in the render build apply it, or ride a standin' });
        h.setTransportMode('Horse');
        mounts.set('player', { seed: seed ?? 1, look: look ?? 0, lift: 0, lifted: false });
        return { id: 'player', horse: { seed: seed ?? 1, look: look ?? 0 }, drawn: rigOn(), rig: rigOn(), seam: true };
      }
      if (mounts.get(key)?.lifted) { const f = feetOf(key); place(key, [f[0], f[1] - mounts.get(key).lift, f[2]], yawOf(key)); }   // re-mounted: set down first
      const on = rigOn();
      mounts.set(key, { seed: seed ?? 1, look: look ?? 0, lift: l ?? SEAT_LIFT_M, lifted: on });
      if (on) { const f = feetOf(key); place(key, [f[0], f[1] + mounts.get(key).lift, f[2]], yawOf(key)); }
      seam();
      return { id: key, horse: { seed: seed ?? 1, look: look ?? 0 }, drawn: on && typeof h.setMountOffers === 'function', rig: on, seam: typeof h.setMountOffers === 'function' };
    },
    'actor.dismount': ({ id }) => {
      const key = resolve(id);
      if (key === 'player') { h.setTransportMode?.('Foot'); const had = mounts.delete('player'); seam(); return { id: 'player', dismounted: had }; }
      const m = mounts.get(key);
      if (m?.lifted) { const f = feetOf(key); place(key, [f[0], f[1] - m.lift, f[2]], yawOf(key)); }
      const had = mounts.delete(key);
      seam();
      return { id: key, dismounted: had };
    },
    'actor.mounts': () => ({ mounts: [...mounts].map(([id, m]) => ({ id, seed: m.seed, look: m.look, lift: m.lift, lifted: m.lifted })), rig: rigOn(), seam: typeof h.setMountOffers === 'function', offers: offers().map((o) => ({ key: o.key, feet: o.feet.map((v) => Math.round(v * 100) / 100), yaw: o.yaw, speed: Math.round(o.speed * 100) / 100 })) }),
  };
  return { rides, mounts, offers, commands };
}

const legsTotal = (legs) => { let t = 0; for (let i = 1; i < legs.length; i++) t += Math.hypot(legs[i][0] - legs[i - 1][0], legs[i][1] - legs[i - 1][1]); return Math.round(t * 100) / 100; };
