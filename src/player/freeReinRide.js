import { freeReinOn, readFreeReinSettings, TRANSPORT, freeReinState, freeReinFrame, canRun, ridingAudioTick, horseRect, clips } from '../systems/freeRein/index.js';
import { STEP_INTERVAL } from '../systems/freeRein/clips.js';
import { TRANSPORT_MODES } from '../systems/transport.js';
import { eventActions } from '../ui/input.js';
import { fieldOfView } from '../ui/viewSettings.js';
import { turnViewFor } from './lookFilter.js';
import { createFreeReinWidget, loadWidgetFrame } from './freeReinWidget.js';

const DEG = 180 / Math.PI;
const MIRROR = Object.freeze({ u0: 1, v0: 0, u1: 0, v1: 1 });
export const RIDE_LOOP = 'riding';
export const FREE_REIN_KEY_ACTIONS = Object.freeze(['RideSteeringType', 'RideThrottleType', 'RideViewType', 'RideCenterHorse', 'RideCenterView', 'Run', 'Sneak', 'AutoRun']);
export const FREE_REIN_CLIPS = Object.freeze([
  ...clips.WALK_STEPS, ...clips.SPRINT_STEPS, ...clips.HORSE_NOISE, ...clips.HORSE_MOUNT, ...clips.HORSE_DISMOUNT,
  ...clips.HORSE_COLLISION, ...clips.HORSE_WINDED, ...clips.CAMEL_NOISE, ...clips.CAMEL_COLLISION, ...clips.CAMEL_WINDED,
]);
export const freeReinClipKey = (name) => `freeRein:${name}`;

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;
const CLIP_URLS = IN_BROWSER ? import.meta.glob('../../vendor/free-rein/Sound/*.ogg', { eager: true, query: '?url', import: 'default' }) : {};
async function fetchClip(name) {
  const url = CLIP_URLS[`../../vendor/free-rein/Sound/${name}.ogg`];
  if (!url) return null;
  const r = await fetch(url);
  return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
}

export const transportOf = (mode) => (mode === TRANSPORT_MODES.Horse ? TRANSPORT.Horse : mode === TRANSPORT_MODES.Cart ? TRANSPORT.Cart : TRANSPORT.Foot);
const wrap180 = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

let _pageKeys = null;
export function rideKeys(target = globalThis) {
  if (_pageKeys) return _pageKeys;
  const held = new Map(), down = new Set(), up = new Set();
  const ours = (e) => eventActions(e).filter((a) => FREE_REIN_KEY_ACTIONS.includes(a));
  const onDown = (e) => {
    if (e.repeat) return;
    for (const a of ours(e)) {
      if (!held.get(a)?.size) down.add(a);
      if (!held.has(a)) held.set(a, new Set());
      held.get(a).add(e.code);
    }
  };
  const letGo = (code) => { for (const [a, h] of held) if (h.delete(code) && !h.size) up.add(a); };
  const onUp = (e) => letGo(e.code);
  const onBlur = () => { for (const [a, h] of held) if (h.size) { h.clear(); up.add(a); } };
  if (typeof target?.addEventListener === 'function') {
    target.addEventListener('keydown', onDown, true);
    target.addEventListener('keyup', onUp, true);
    target.addEventListener('blur', onBlur);
  }
  _pageKeys = Object.freeze({
    take() { const f = { down: new Set(down), up: new Set(up) }; down.clear(); up.clear(); return f; },
    held: (a) => !!held.get(a)?.size,
  });
  return _pageKeys;
}

export function createFreeReinRide({
  player, audio = null, renderer = null, lookYaw = () => 0, lookPitch = () => 0, paused = () => false, groundHeightAt = null,
  ridingVolumeScale = () => 1, travelling = () => null, on = freeReinOn, read = undefined, keys = rideKeys(), roll = Math.random, clipBytes = fetchClip, widgetLoad = loadWidgetFrame,
} = {}) {
  const widget = createFreeReinWidget({ renderer, load: widgetLoad });
  let s = null, st = null, last = null, now = 0, beat = 0, stopAt = null, clipsAsked = false;
  let prev = { forwards: false, backwards: false };
  const queue = [];
  const play = (clip, volume) => { if (audio && volume > 0) audio.playOneShot(typeof clip === 'number' ? clip : freeReinClipKey(clip), volume); };

  function loadClips() {
    if (clipsAsked || !audio?.registerSound) return;
    clipsAsked = true;
    Promise.allSettled(FREE_REIN_CLIPS.map(async (n) => { const b = await clipBytes(n); return b ? audio.registerSound(freeReinClipKey(n), b) : false; }))
      .then((r) => { const lost = r.filter((x) => x.status !== 'fulfilled' || x.value !== true).length; if (lost && IN_BROWSER) console.warn(`[freeRein] ${lost} of ${r.length} clips unavailable`); });
  }

  function groundNormal() {
    if (!player.grounded) return null;
    if (!groundHeightAt || !player.pos) return [0, 1, 0];
    const [x, , z] = player.pos;
    const dx = (groundHeightAt(x + 1, z) - groundHeightAt(x - 1, z)) / 2;
    const dz = (groundHeightAt(x, z + 1) - groundHeightAt(x, z - 1)) / 2;
    if (!Number.isFinite(dx) || !Number.isFinite(dz)) return [0, 1, 0];
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  }

  function frameIn(held, mode) {
    const k = keys.take();
    const look = lookYaw() * DEG;
    const up = lookPitch() * DEG;
    const forwards = !!held?.forwards, backwards = !!held?.backwards;
    const inp = {
      mode, paused: paused(), travelling: travelling(), playerYaw: look, lookYaw: look, lookPitch: -up, lookX: 0, lookY: 0, pitch: up,
      forward: forwards, back: backwards, left: !!held?.left, right: !!held?.right, run: keys.held('Run'), sneak: keys.held('Sneak'),
      forwardStarted: forwards && !prev.forwards, backStarted: backwards && !prev.backwards, runStarted: k.down.has('Run'),
      autorunStarted: k.down.has('AutoRun'), autorun: !!held?.autorun, toggleRun: false, runningMode: false,
      keys: {
        steeringUp: k.up.has('RideSteeringType'), throttleUp: k.up.has('RideThrottleType'), viewUp: k.up.has('RideViewType'),
        centerViewDown: k.down.has('RideCenterView'), centerHorseHeld: keys.held('RideCenterHorse'),
      },
      running: !!player.isRunning, sneaking: !!player.isSneaking, standingStill: !!player.standing, grounded: !!player.grounded,
      loading: false, repositioning: false, onExteriorWater: !!player.onExteriorWater, falling: !!player.falling, moveY: player.velY ?? 0,
      groundNormal: groundNormal(), aheadBlocked: false, time: now, unscaledTime: now, soundVolume: ridingVolumeScale(), dfAudioEnabled: true,
      rolls: { mount: roll(), dismount: roll(), collision: roll(), winded: roll(), noise: roll(), wait: roll(), land: roll(), vocal: roll() },
      riderSpeed: held?.riderSpeed,
    };
    prev = { forwards, backwards };
    return inp;
  }

  function loopOp(op) {
    if (!audio) return;
    if (op.stop) { stopAt = null; audio.setLoop(RIDE_LOOP, null); return; }
    if (op.stopAfter != null) { stopAt = now + op.stopAfter; return; }
    stopAt = null;
    audio.setLoop(RIDE_LOOP, op.play ?? st.loop.clip, { volume: op.volume ?? st.loop.volume, pitch: op.pitch ?? st.loop.pitch });
  }

  function apply(out, inp, dt) {
    for (const x of out.sounds) play(x.clip, x.volume);
    if (out.landing) for (const l of out.landing) queue.push({ at: now + l.at, clip: l.clip, volume: l.volume });
    if (out.loop) loopOp(out.loop);
    if (out.toggleAutorun != null) player.toggleAutorun = out.toggleAutorun;
    if (out.limitDiagonalSpeed != null) player.limitDiagonalSpeed = out.limitDiagonalSpeed;
    if (out.alignView) turnViewFor(wrap180(st.yaw - inp.lookYaw) / DEG);
    else if (out.facing) turnViewFor(wrap180(out.facing.yaw - inp.lookYaw) / DEG, -(out.facing.pitch - inp.lookPitch) / DEG);
    if (s.customAudio && st.audioRiding && !inp.paused) {
      beat += dt;
      while (beat >= STEP_INTERVAL) { beat -= STEP_INTERVAL; const c = ridingAudioTick(st, st.isTravelling); if (c) play(c, 0.5 * inp.soundVolume * s.customAudioVolume); }
    } else beat = 0;
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].at <= now) { play(queue[i].clip, queue[i].volume); queue.splice(i, 1); }
    if (stopAt != null && now >= stopAt) { stopAt = null; if (!st.loop.playing) audio?.setLoop(RIDE_LOOP, null); }
  }

  function release() {
    player.limitDiagonalSpeed = true;
    if (st?.loop.playing) audio?.setLoop(RIDE_LOOP, null);
    s = null; st = null; last = null; queue.length = 0; stopAt = null; beat = 0;
  }

  const riding = () => !!(st?.wasRiding && on());

  return {
    axes(dt, held) {
      if (!on()) { if (st) release(); return null; }
      const mode = transportOf(player.transportMode);
      if (mode !== TRANSPORT.Foot && !st?.wasRiding) {
        s = readFreeReinSettings(read);
        st ??= freeReinState(s);
        if (s.customAudio) loadClips();
        keys.take();
      }
      if (!st) return null;
      now += dt;
      const inp = frameIn(held, mode);
      last = freeReinFrame(st, s, inp, dt);
      apply(last, inp, dt);
      if (!last.forces) return null;
      // A journey's drive owns the body: the horse, let go, turns after its bearing at the real-time rate, so at x60 its
      // own push is an arc the steering never felt and a strafe it reads as the rider's hand - no detour, no stop. Only a
      // turn key held is the hand.
      if (inp.travelling && !inp.left && !inp.right) return { forward: 0, strafe: 0 };
      return { forward: last.forces.vertical, strafe: last.forces.horizontal };
    },
    runGate(mode) {
      const m = transportOf(mode);
      return riding() && m !== TRANSPORT.Foot ? canRun(st, s, m) : null;
    },
    pitchFloor: () => (riding() && last?.pitchMaxLimit != null ? last.pitchMaxLimit : null),
    rides: riding,
    frameIndex: () => st?.frameIndex ?? 0,
    rect(ui, art, hudOffset) {
      const r = horseRect(st, s, { screen: { x: 0, y: 0, width: ui.width, height: ui.height }, tex: { width: art.width, height: art.height }, fov: fieldOfView() * DEG, hudOffset, thirdPerson: false });
      if (!r) return null;
      return r.width < 0 ? { rect: { x: r.x + r.width, y: r.y, w: -r.width, h: r.height }, uv: MIRROR } : { rect: { x: r.x, y: r.y, w: r.width, h: r.height }, uv: undefined };
    },
    drawWidget(ui, hudOffset) {
      if (!riding() || !renderer) return [];
      return widget.draw(st, s, { ui, hudOffset, mode: transportOf(player.transportMode), paused: paused(), riding: true, sneaking: !!player.isSneaking, running: !!player.isRunning });
    },
    settings: () => s,
    state: () => st,
    last: () => last,
  };
}
