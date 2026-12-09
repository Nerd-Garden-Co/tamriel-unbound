// @ts-check
// M2-6: the lure's life [IL_2654 LureMotor] as one pure step a frame over the state SetLure starts [IL_1950]: the bite
// roll, the nibble's window, the reel toward the feet, the hooked fish's runs and the line that parts under them, the
// fatigue of the fight, the catch. The coroutine's waits (0.2 s after the tug, 0.5 s after the run starts) are the
// state's `wait` and `pending`; a frame inside a wait does nothing else, as the coroutine sleeps.
import { tune } from './fishingTunables.js';
import { waterTileAt } from './fishingWater.js';
import { lerp3 } from './fishingCast.js';
import { rodDurability } from './fishingDurability.js';
import { catchResult } from './fishingCatch.js';
import { FISHING_TEXT as T } from './fishingText.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * clamp01(t);
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Vector3.MoveTowards. */
export function moveTowards(a, b, maxDelta) {
  const d = dist3(a, b);
  if (d <= maxDelta || d === 0) return [b[0], b[1], b[2]];
  const k = maxDelta / d;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
/** Quaternion.AngleAxis(deg, up) * v - a turn about the up axis, Unity's hand. */
export function turnAboutUp(v, deg) {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const x = v[0] * c + v[2] * s, z = -v[0] * s + v[2] * c;
  const l = Math.hypot(x, v[1], z) || 1;
  return [x / l, v[1] / l, z / l];
}

/** SetLure: the hook at a point, the motor fresh; the strength is read once here, the luck every frame. */
export function newLure(pos, strength) {
  return {
    lure: [pos[0], pos[1], pos[2]], strength: Math.trunc(strength), motorSpeed: tune('fishing.reel.motorSpeed'),
    hasNibble: false, fishHooked: false, timer: 0, nibbleTimer: 0, snapTimer: 0,
    dashing: false, dashStart: null, dashEnd: null, dashProgress: 0, dashTimer: 0, dashCooldown: 0,
    reelSound: false, wait: 0, pending: null, ended: null,
  };
}

const sound = (ev, clip, key) => ev.sounds.push({ clip, volume: tune(key) });
const idle = (s, ev, end) => { s.lure = null; s.ended = end; ev.end = end; ev.rodIdle = true; };

function startRun(s, ev, forward, rolls) {
  const turn = tune('fishing.dash.turn');
  const dir = turnAboutUp(forward, -turn + rolls() * 2 * turn);
  s.dashStart = [...s.lure];
  const d = tune('fishing.dash.distance');
  s.dashEnd = [s.dashStart[0] + dir[0] * d, s.dashStart[1] + dir[1] * d, s.dashStart[2] + dir[2] * d];
  s.dashProgress = 0;
  sound(ev, 'Tug', 'fishing.sound.hookTug');
  s.wait = tune('fishing.dash.tugWait');
}

/** The run's two moves a frame [IL_3368..IL_347b]: the water-checked step, then the unchecked one the mod adds after it. */
function runStep(s, dt, terrains) {
  if (!s.dashing) return;
  const step = tune('fishing.dash.speedFactor') * s.motorSpeed * dt;
  const len = dist3(s.dashEnd, s.dashStart);
  let p = s.dashProgress;
  if (len > 0) p = clamp01(p + step / len);
  const at = lerp3(s.dashStart, s.dashEnd, p);
  if (waterTileAt(at, terrains)) { s.lure = at; s.dashProgress = p; } else s.dashing = false;
  if (!s.lure) return;
  if (len > 0) s.dashProgress += step / len;
  s.dashProgress = clamp01(s.dashProgress);
  s.lure = lerp3(s.dashStart, s.dashEnd, s.dashProgress);
  if (s.dashProgress >= 1) s.dashing = false;
}

/** The checks after a hook or a run resumes [IL_31aa..]: a new run on the cooldown, the run's moves, the key that ends the fight. */
function afterHook(s, ev, input, rolls) {
  const { dt, terrains } = input;
  if (s.fishHooked && !s.dashing) {
    s.dashCooldown += dt;
    if (s.dashCooldown >= tune('fishing.dash.cooldown')) {
      s.dashTimer += dt;
      if (s.dashTimer >= tune('fishing.dash.interval')) {
        s.dashTimer = 0;
        if (rolls() < tune('fishing.dash.chance')) {
          startRun(s, ev, input.forward, rolls);
          s.dashCooldown = 0;
          s.pending = 'tug';
          return;
        }
      }
    }
  }
  runStep(s, dt, terrains);
  if (s.fishHooked && input.activationDown) {
    ev.durability = rodDurability(input.rods, input.premium, rolls);
    if (!input.showRod) {
      const hooked = s.fishHooked;
      s.hasNibble = false;
      if (hooked) { s.fishHooked = false; ev.messages.push(T.fishGotAway); }
      idle(s, ev, 'keyDown');
    }
  }
}

/**
 * One frame of the motor.
 * @param {ReturnType<typeof newLure>} s
 * @param {{dt: number, hudOnTop: boolean, mouse0Down: boolean, mouse1Held: boolean, activationDown: boolean, showRod: boolean,
 *   pos: number[], forward: number[], luck: number, fatigue: number, usingBait: boolean, premium: boolean,
 *   rods: readonly {premium: boolean, condition: number}[], terrains: readonly import('./fishingWater.js').Terrain[],
 *   puddleOn?: boolean, climateIndex?: number, depthFraction?: number}} input
 * @param {() => number} rolls
 */
export function lureFrame(s, input, rolls) {
  const ev = { messages: [], sounds: [], fatigue: 0, catch: null, durability: null, end: null, rodIdle: false, reelLoop: null };
  if (s.ended) return ev;
  const { dt, terrains } = input;
  if (s.pending) {
    s.wait -= dt;
    if (s.wait > 0) return ev;
    s.wait = 0;
    if (s.pending === 'tug') { sound(ev, 'Dash', 'fishing.sound.dash'); s.dashing = true; s.wait = tune('fishing.dash.runWait'); s.pending = 'run'; return ev; }
    s.pending = null;
    sound(ev, 'Dash', 'fishing.sound.dash');
    afterHook(s, ev, input, rolls);
    return ev;
  }
  if (!s.lure) { s.ended = 'lureGone'; ev.end = 'lureGone'; return ev; }
  if (!input.hudOnTop) { s.ended = 'window'; ev.end = 'window'; return ev; }
  const p = input.pos;
  const luckBonus = Math.trunc(input.luck / tune('fishing.bite.luckDivisor'));
  const base = input.mouse1Held ? tune('fishing.bite.baseReel') : tune('fishing.bite.baseIdle');
  const denom = Math.max(1, base - luckBonus);
  const falloff = tune('fishing.bite.distanceFalloff');
  const d = Math.hypot(s.lure[0] - p[0], s.lure[2] - p[2]);
  const factor = d <= falloff ? lerp(tune('fishing.bite.distanceFloor'), 1, d / falloff) : 1;
  const chance = (1 / denom) * factor * (input.usingBait ? tune('fishing.bite.baitFactor') : 1);
  s.timer += dt;
  if (s.timer >= tune('fishing.bite.rollSeconds') && !s.hasNibble && !s.fishHooked) {
    s.timer = 0;
    if (rolls() <= chance) { s.hasNibble = true; s.nibbleTimer = tune('fishing.bite.nibbleSeconds'); ev.messages.push(T.gotABite); sound(ev, 'Tug', 'fishing.sound.tug'); }
  }
  if (s.hasNibble) { s.nibbleTimer -= dt; if (s.nibbleTimer <= 0) s.hasNibble = false; }
  const close = tune('fishing.reel.closeEnough');
  const reelOn = () => { if (!s.reelSound) { s.reelSound = true; ev.reelLoop = tune('fishing.sound.reel'); } };
  if (input.mouse1Held && !s.fishHooked) {
    reelOn();
    const at = moveTowards(s.lure, [p[0], s.lure[1], p[2]], s.motorSpeed * dt);
    if (waterTileAt(at, terrains)) s.lure = at;
    if (Math.abs(s.lure[0] - p[0]) < close && Math.abs(s.lure[2] - p[2]) < close) { ev.messages.push(T.failToCatch); idle(s, ev, 'noQuarry'); return ev; }
  } else if (input.mouse1Held && s.fishHooked) {
    s.motorSpeed = tune('fishing.reel.hookedBase') + Math.trunc(s.strength / tune('fishing.reel.hookedStrengthDivisor'));
    reelOn();
    const at = moveTowards(s.lure, [p[0], s.lure[1], p[2]], s.motorSpeed * dt);
    if (waterTileAt(at, terrains)) s.lure = at;
    // the catch is judged where the reel left the hook, before the fish's run moves it again this frame [IL_2ca4]
    const dx = Math.abs(s.lure[0] - p[0]), dz = Math.abs(s.lure[2] - p[2]);
    const loss = Math.ceil(lerp(tune('fishing.reel.fatigueHigh'), tune('fishing.reel.fatigueLow'), s.strength / 100) * dt);
    if (loss > 0) ev.fatigue = loss;
    if (input.fatigue - ev.fatigue <= tune('fishing.reel.tooTiredAt')) {
      s.hasNibble = false; s.fishHooked = false;
      ev.durability = rodDurability(input.rods, input.premium, rolls);
      sound(ev, 'Dash', 'fishing.sound.dash');
      ev.messages.push(T.tooTired);
      idle(s, ev, 'tooTired');
      return ev;
    }
    if (s.dashing) {
      const step = tune('fishing.dash.speedFactor') * s.motorSpeed * dt;
      const len = dist3(s.dashEnd, s.dashStart);
      const prog = s.dashProgress + step / len;
      const at2 = lerp3(s.dashStart, s.dashEnd, prog);
      if (waterTileAt(at2, terrains)) { s.lure = at2; s.dashProgress = clamp01(prog); } else s.dashing = false;
      s.snapTimer += dt;
      if (s.snapTimer >= tune('fishing.dash.snapEvery')) {
        s.snapTimer = 0;
        if (rolls() < tune('fishing.dash.snapChance')) {
          s.hasNibble = false; s.fishHooked = false;
          ev.durability = rodDurability(input.rods, input.premium, rolls);
          ev.messages.push(T.fishGotAway);
          idle(s, ev, 'gotAway');
          return ev;
        }
      }
    }
    if (dx < close && dz < close) {
      s.hasNibble = false; s.fishHooked = false;
      ev.messages.push(T.caughtAFish);
      ev.catch = catchResult({ luck: input.luck, puddleOn: input.puddleOn, climateIndex: input.climateIndex, depthFraction: input.depthFraction }, rolls);
      if (ev.catch.pearl) ev.messages.push(T.caughtAPearl);
      idle(s, ev, 'caught');
      return ev;
    }
  }
  if (s.hasNibble && input.mouse0Down) {
    s.fishHooked = true; s.hasNibble = false;
    ev.messages.push(T.fishHooked);
    startRun(s, ev, input.forward, rolls);
    s.dashTimer = 0;
    s.pending = 'tug';
    return ev;
  }
  afterHook(s, ev, input, rolls);
  return ev;
}
