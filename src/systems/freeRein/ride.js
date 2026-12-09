// @ts-check
// M2-8b: Update (IL_1874-IL_3727) as one frame of the law. The host hands in what the mod read off the game each
// frame and takes back what it wrote: the forces on the motor, the facing it set, the pitch ceiling, the words it
// toggled, the sounds it started, the picture it drew.

import { THROTTLE, STEERING, VIEW, SPEEDS, GALLOPING } from './settings.js';
import { TRANSPORT, resetVariables } from './state.js';
import { steerFrame } from './steer.js';
import { throttleKeys, throttleEase } from './throttle.js';
import { tokenFrame, staminaFrame, chargeFrame } from './gallop.js';
import { inertiaFrame, slopeFrame, pitchMaxLimit } from './inertia.js';
import { gaitFor, startRidingAudio, stopRidingAudio, classicLoop, customLoopVolume, neighFrame, landingSteps } from './audio.js';
import { ridingPicture, animFrameTime, animStep } from './draw.js';
import { HORSE_MOUNT, HORSE_DISMOUNT, HORSE_COLLISION, HORSE_WINDED, HORSE_NOISE, CAMEL_COLLISION, CAMEL_WINDED, CAMEL_NOISE, CLASSIC, GAITS, pick, isCamel } from './clips.js';
import { dirOfYaw, yawOfDir, signedAngle, rotateY, toLocal, sign } from './vec.js';

const TOP = SPEEDS.length - 1;
const isRiding = (mode) => mode === TRANSPORT.Horse || mode === TRANSPORT.Cart;

/** The popups the mode keys say (IL_1e4a-IL_1f16). */
export const POPUPS = Object.freeze({ reinsHeld: 'You grasp the reins', reinsLetGo: 'You let go of the reins', hold: 'Hold throttle', press: 'Press throttle', locked: 'Locked view', free: 'Free view' });

/** A one-shot the host plays: the clip name (a vendored Ogg) or a classic SOUND id, at a volume. */
const sound = (out, clip, volume, extra) => out.sounds.push({ clip, volume: Math.round(volume * 1e6) / 1e6, ...extra });

/**
 * One frame. `inp` carries: mode, paused, travelling (null without Travel Options), playerYaw, lookYaw, lookPitch,
 * lookX, lookY, pitch (the camera's, up positive), forward/back/left/right/run/sneak held, forwardStarted/backStarted/
 * runStarted/autorunStarted, autorun (the toggle as it stands), toggleRun, runningMode, keys {steeringUp, throttleUp,
 * viewUp, centerViewDown, centerHorseHeld}, running, sneaking, standingStill, grounded, loading, repositioning,
 * onExteriorWater, falling, moveY, groundNormal, aheadBlocked, time, unscaledTime, soundVolume, dfAudioEnabled,
 * rolls {mount, dismount, collision, winded, noise, wait, land, vocal}, riderSpeed (the rider's live Speed, when the host
 * hands it: player/speedPays.js riderHandling).
 */
export function freeReinFrame(st, s, inp, dt) {
  const out = { sounds: [], popups: [], events: [], forces: null, facing: null, alignView: false, pitchMaxLimit: null, drawHorse: null, toggleAutorun: null, runningMode: null, sneakingOff: false, limitDiagonalSpeed: null, runSpeedMod: null, picture: null, frameIndex: st.frameIndex, loop: null, landing: null, vocalize: false };
  if (inp.paused) return out;
  const mode = inp.mode;
  const customVol = (base) => base * inp.soundVolume * s.customAudioVolume;
  const camel = isCamel(s.rideIndex, st.rideIndexMod);
  if (isRiding(mode)) {
    if (inp.travelling != null) {
      st.isTravelling = inp.travelling;
      if (st.isTravelling && !st.wasTravelling) {
        if (s.fullSpeedOnTravel) { if (st.throttle === THROTTLE.Hold) out.toggleAutorun = true; else st.speedIndex = TOP; }
        st.wasTravelling = st.isTravelling;
      }
      if (!st.isTravelling && st.wasTravelling) {
        resetVariables(st, inp.playerYaw);
        if (s.fullSpeedOnTravel) { if (st.throttle === THROTTLE.Hold) out.toggleAutorun = false; else st.speedIndex = 1; }
        st.wasTravelling = st.isTravelling;
      }
    }
    if (st.lastTransportMode !== mode || !st.wasRiding) {
      if (!st.wasRiding) {
        st.wasRiding = true;
        resetVariables(st, inp.playerYaw);
        out.limitDiagonalSpeed = false;
        out.runSpeedMod = st.modRunSpeed;
        out.events.push('mounted');
      }
      const pic = ridingPicture(s, mode);
      if (pic.name !== st.lastTextureName) { st.ridingTexture = pic; st.lastTextureName = pic.name; st.frameIndex = 0; out.picture = pic; }
      st.loop = { clip: mode === TRANSPORT.Horse ? CLASSIC.clop2 : CLASSIC.cart, playing: false, looping: false, pitch: 1, volume: 0 };
      st.lastTransportMode = mode;
      if (s.customAudio) sound(out, pick(HORSE_MOUNT, inp.rolls.mount), customVol(0.25));
    }
    if (inp.runStarted && s.customAudio && s.playerVocalization) out.vocalize = true;
    slopeFrame(st, s, inp.groundNormal, dt);
    out.pitchMaxLimit = pitchMaxLimit(st);
    const cart = mode === TRANSPORT.Cart;
    out.drawHorse = false;
    if (inp.keys.steeringUp) {
      st.steering = st.steering === STEERING.Mouse ? STEERING.Key : STEERING.Mouse;
      out.popups.push(st.steering === STEERING.Mouse ? POPUPS.reinsHeld : POPUPS.reinsLetGo);
    }
    if (inp.keys.throttleUp) {
      st.throttle = st.throttle === THROTTLE.Hold ? THROTTLE.Press : THROTTLE.Hold;
      if (st.throttle === THROTTLE.Hold) { st.speedIndex = 1; out.popups.push(POPUPS.hold); } else out.popups.push(POPUPS.press);
    }
    if (inp.keys.viewUp) {
      st.view = st.view === VIEW.Locked ? VIEW.Free : VIEW.Locked;
      out.popups.push(st.view === VIEW.Locked ? POPUPS.locked : POPUPS.free);
    }
    if (inp.autorunStarted && st.throttle !== THROTTLE.Hold) st.speedIndex = st.speedIndex !== 0 ? TOP : 1;
    const steer = steerFrame(st, s, { left: inp.left, right: inp.right, cart, playerYaw: inp.playerYaw, centerViewDown: inp.keys.centerViewDown, centerHorseHeld: inp.keys.centerHorseHeld, lookYaw: inp.lookYaw, lookPitch: inp.lookPitch, lookX: inp.lookX, lookY: inp.lookY, riderSpeed: inp.riderSpeed }, dt);
    out.facing = steer.facing;
    out.alignView = steer.alignView;
    const keys = throttleKeys(st, { forward: inp.forward, back: inp.back, forwardStarted: inp.forwardStarted, backStarted: inp.backStarted, run: inp.run, sneak: inp.sneak, autorun: inp.autorun, cart, aheadBlocked: inp.aheadBlocked });
    out.sneakingOff = keys.sneakingOff;
    if (keys.balked) {
      if (s.customAudio && inp.time - st.lastCollision > 2) {
        sound(out, pick(camel ? CAMEL_COLLISION : HORSE_COLLISION, inp.rolls.collision), customVol(0.5));
        st.lastCollision = inp.time;
      }
      out.events.push('balked');
    }
    const token = tokenFrame(st, s, { paused: inp.paused, runStarted: inp.runStarted, mode }, dt);
    if (token.winded) sound(out, pick(camel ? CAMEL_WINDED : HORSE_WINDED, inp.rolls.winded), customVol(0.5));
    if (token.charged) out.events.push('charge');
    const stamina = staminaFrame(st, s, { paused: inp.paused, running: inp.running, run: inp.run }, dt);
    if (stamina.winded) {
      sound(out, pick(camel ? CAMEL_WINDED : HORSE_WINDED, inp.rolls.winded), customVol(0.5));
      if (inp.autorun) out.toggleAutorun = false;
      if (inp.toggleRun) out.events.push('toggleRunOff');
      if (inp.runningMode) out.runningMode = false;
    }
    throttleEase(st, s, { forward: inp.forward, back: inp.back, autorun: inp.autorun, cart, riderSpeed: inp.riderSpeed }, dt);
    st.moveVector = dirOfYaw(st.yaw);
    st.angleYaw = signedAngle(dirOfYaw(inp.playerYaw), st.moveVector, [0, 1, 0]);
    st.anglePitch = inp.pitch;
    const world = [st.moveVector[0] * st.currentThrottle + st.strafeVector[0], 0, st.moveVector[2] * st.currentThrottle + st.strafeVector[2]];
    const local = toLocal(world, inp.playerYaw);
    out.forces = { horizontal: local[0], vertical: local[2] };
    inertiaFrame(st, s, { running: inp.running, falling: inp.falling, moveY: inp.moveY }, dt);
    if (s.limitYaw && (st.angleYaw > s.limitYawAngle || st.angleYaw < -s.limitYawAngle)) {
      const turned = rotateY(st.moveVector, -s.limitYawAngle * sign(st.angleYaw));
      out.facing = { yaw: yawOfDir(turned) + st.currentYaw, pitch: inp.lookPitch };
    }
    if (inp.grounded && !st.wasGrounded && !inp.loading && !inp.repositioning) out.landing = landingSteps(st.sprint, inp.rolls.land, GAITS.gaitLand).map((x) => ({ ...x, volume: Math.round(customVol(0.25) * 1e6) / 1e6 }));
  } else if (st.wasRiding) {
    out.drawHorse = true;
    out.pitchMaxLimit = 90;
    out.limitDiagonalSpeed = true;
    out.runSpeedMod = 0;
    out.events.push('dismounted');
    if (s.customAudio) {
      sound(out, pick(HORSE_DISMOUNT, inp.rolls.dismount), customVol(0.25));
      if (st.audioRiding) stopRidingAudio(st);
    }
    if (st.loop.playing) out.loop = { stopAfter: 0.2 };
    st.loop.playing = false; st.loop.looping = false;
    st.wasRiding = false;
  }
  const charging = chargeFrame(st, dt);
  if (charging != null) out.runningMode = charging;
  if (isRiding(mode)) ridingSounds(st, s, inp, dt, out, mode, camel);
  st.wasGrounded = inp.grounded;
  if (st.currentThrottle !== 0) st.lastThrottle = st.currentThrottle;
  if (st.moveVector[0] * st.moveVector[0] + st.moveVector[2] * st.moveVector[2] > 0) st.lastMoveVector = st.moveVector;
  out.frameIndex = st.frameIndex;
  return out;
}

/** IL_301e-IL_36df: the animation frame, the riding loop (custom or classic) and the neigh. */
function ridingSounds(st, s, inp, dt, out, mode, camel) {
  const customVol = (base) => base * inp.soundVolume * s.customAudioVolume;
  const idle = inp.standingStill && st.targetYaw === 0;
  if (idle || inp.paused || inp.loading) {
    st.lastFrameTime = 0; st.frameIndex = 0;
    if (s.customAudio && st.audioRiding) stopRidingAudio(st);
    if (st.loop.playing) { out.loop = { stopAfter: 0.2 }; st.loop.playing = false; st.loop.looping = false; }
    neigh(st, s, inp, out, camel);
    return;
  }
  const pace = inp.sneaking ? 0.8 : 1.0;
  const runPace = inp.running ? 1.2 : 1.0;
  st.animFrameTime = animFrameTime(st, s, st.currentGait ? GAITS[st.currentGait].length : 0, pace, runPace);
  animStep(st, inp.unscaledTime);
  if (inp.grounded && inp.onExteriorWater) {
    if (st.loop.playing) { out.loop = { stop: true }; st.loop.playing = false; }
    neigh(st, s, inp, out, camel);
    return;
  }
  if (s.customAudio) {
    st.loop.volume = customLoopVolume(pace, inp.soundVolume, s.customAudioVolume);
    if (mode === TRANSPORT.Cart) {
      if (st.isTravelling) { if (st.loop.playing) { out.loop = { stop: true }; st.loop.playing = false; } }
      else if (!st.loop.playing) { st.loop.playing = true; st.loop.looping = true; out.loop = { play: st.loop.clip, looping: true, volume: st.loop.volume }; }
    }
    const g = gaitFor(st, mode, inp.running);
    st.sprint = g.sprint;
    if (!st.audioRiding || g.gait !== st.currentGait) { startRidingAudio(st, g.gait); out.events.push(`gait:${g.gait}`); }
  } else {
    const c = classicLoop(st, mode, pace, runPace, inp.standingStill, inp.soundVolume);
    if (c.clip != null) st.loop.clip = c.clip;
    st.loop.pitch = c.pitch; st.loop.volume = c.volume;
    if (!st.loop.playing) { st.loop.playing = true; out.loop = { play: st.loop.clip, pitch: c.pitch, volume: c.volume }; }
    else out.loop = { pitch: c.pitch, volume: c.volume };
  }
  neigh(st, s, inp, out, camel);
}

function neigh(st, s, inp, out, camel) {
  const n = neighFrame(st, s, { time: inp.time, dfAudioEnabled: inp.dfAudioEnabled, rollWait: inp.rolls.wait, rollClip: inp.rolls.noise, soundVolume: inp.soundVolume }, (roll) => pick(camel ? CAMEL_NOISE : HORSE_NOISE, roll));
  if (n) out.sounds.push({ clip: n.clip, volume: Math.round(n.volume * 1e6) / 1e6 });
}

/** IsMovingLessThanHalfSpeed (IL_0348): standing still, or the horizontal move under a unit past half the walk. */
export function movingLessThanHalfSpeed({ standingStill, crouching, walkSpeed, baseSpeed, moveX, moveZ }) {
  if (standingStill) return true;
  const half = 1 + (crouching ? walkSpeed : baseSpeed) / 2;
  return half > Math.hypot(moveX, moveZ);
}

export { GALLOPING };
