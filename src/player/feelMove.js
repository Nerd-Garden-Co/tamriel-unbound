// @ts-check
// FEEL-GUIDE section 3: the movement feel's laws - the ramps, the jump's grace, the landing, the
// stride, the look's pad curve, the mount's eye and the swimmer's float - pure, so both trees pin the same numbers.
// Every number here is a ruleset row (G) or a player row (P) under the names below; the Rust twin declares the same
// G names in tuo_tunables (tuo-stages motor/feel.rs). A G row is read at each use (feelMoveRow), so the server ruleset
// moves it on an online page while an offline game keeps the constant.

import { smoothstep } from '../systems/mathf.js';
import { hotRulesetRows, hotRows } from '../systems/rulesetRows.js';

/** The G rows each scalar answers to. */
export const FEEL_MOVE_TUNABLES = Object.freeze({
  accelS: 'feel.move.ACCEL_S', decelS: 'feel.move.DECEL_S', runDecelS: 'feel.move.RUN_DECEL_S',
  slopeSlow: 'feel.move.SLOPE_SLOW', eyeLagMax: 'feel.move.EYE_LAG_MAX',
  coyoteS: 'feel.jump.COYOTE_S', bufferS: 'feel.jump.BUFFER_S', hardFallRattleS: 'feel.jump.HARD_FALL_RATTLE_S',
  foeAccelS: 'feel.foe.ACCEL_S', foeDecelS: 'feel.foe.DECEL_S', foeYawTau: 'feel.foe.YAW_TAU',
  mountAccelS: 'feel.mount.ACCEL_S', mountDecelS: 'feel.mount.DECEL_S',
});

export const ACCEL_S = 0.10;
export const DECEL_S = 0.08;
export const RUN_DECEL_S = 0.12;
export const SLOPE_SLOW = 0.6;
export const SLOPE_SLOW_FROM_DEG = 45;
export const SLOPE_SLOW_TO_DEG = 70;
/** How far the low-passed eye may trail the feet: past a 0.5 m rung, so a step never meets the clamp's edge. */
export const EYE_LAG_MAX = 0.6;
export const COYOTE_S = 0.10;
export const BUFFER_S = 0.08;
export const HARD_FALL_RATTLE_S = 0.3;
export const HARD_FALL_M = 2.5;
export const HARD_FALL_SHARE = 0.6;
export const FOE_ACCEL_S = 0.12;
export const FOE_DECEL_S = 0.10;
export const FOE_YAW_TAU = 0.06;
export const MOUNT_ACCEL_S = 0.5;
export const MOUNT_DECEL_S = 0.35;

/** Each G row's window (FEEL-GUIDE section 8's ranges; the run's stop takes the walk's, and the eye's lag stays past a
 *  0.5 m rung and within two): a server row outside it is held to its edge, so no typo stops a body dead or slides it. */
export const FEEL_MOVE_BOUNDS = Object.freeze({
  'feel.move.ACCEL_S': [0.05, 0.25], 'feel.move.DECEL_S': [0.05, 0.25], 'feel.move.RUN_DECEL_S': [0.05, 0.25],
  'feel.move.SLOPE_SLOW': [0.4, 1], 'feel.move.EYE_LAG_MAX': [0.5, 1],
  'feel.jump.COYOTE_S': [0.06, 0.15], 'feel.jump.BUFFER_S': [0.05, 0.12], 'feel.jump.HARD_FALL_RATTLE_S': [0, 0.6],
  'feel.foe.ACCEL_S': [0.05, 0.3], 'feel.foe.DECEL_S': [0.05, 0.3], 'feel.foe.YAW_TAU': [0.02, 0.15],
  'feel.mount.ACCEL_S': [0.2, 1], 'feel.mount.DECEL_S': [0.2, 1],
});
const moveRows = hotRows({
  'feel.move.ACCEL_S': ACCEL_S, 'feel.move.DECEL_S': DECEL_S, 'feel.move.RUN_DECEL_S': RUN_DECEL_S,
  'feel.move.SLOPE_SLOW': SLOPE_SLOW, 'feel.move.EYE_LAG_MAX': EYE_LAG_MAX,
  'feel.jump.COYOTE_S': COYOTE_S, 'feel.jump.BUFFER_S': BUFFER_S, 'feel.jump.HARD_FALL_RATTLE_S': HARD_FALL_RATTLE_S,
  'feel.foe.ACCEL_S': FOE_ACCEL_S, 'feel.foe.DECEL_S': FOE_DECEL_S, 'feel.foe.YAW_TAU': FOE_YAW_TAU,
  'feel.mount.ACCEL_S': MOUNT_ACCEL_S, 'feel.mount.DECEL_S': MOUNT_DECEL_S,
}, FEEL_MOVE_BOUNDS);

/** The G row in force for `name` (a FEEL_MOVE_TUNABLES name): the server ruleset's on an online page, held to its
 *  window, else the constant. @param {keyof typeof FEEL_MOVE_TUNABLES} name
 *  @param {Readonly<Record<string, number>>|null} [tunables] */
export function feelMoveRow(name, tunables = hotRulesetRows()) {
  const v = moveRows(tunables).get(FEEL_MOVE_TUNABLES[name]);
  if (v === undefined) throw new Error(`feel: no tunable ${name}`);
  return v;
}

/** The landing dip by fall speed: none above -3 m/s, the light dip at -3, DFU's full 0.17 m at -8 and harder. */
export const LAND_DIP_FULL = 0.17;
export const LAND_DIP_LIGHT = 0.06;
export const LAND_DIP_FROM_VY = -3;
export const LAND_DIP_FULL_VY = -8;

/** The bob's ease: in over half a stride, out over a quarter second; a body slower than this is standing. */
export const STRIDE_M = 2.5;
export const BOB_EASE_IN_STRIDES = 0.5;
export const BOB_EASE_OUT_S = 0.25;
export const STRIDE_MIN_SPEED = 0.2;

/**
 * The one stride: footfalls counted on the ground the body covers, STRIDE_M apart, so the bob, the classic and the
 * Immersive footsteps and the hands' pump on the bob land on the same foot. Off the feet (a jump, a fall) it stands;
 * the landing plants a foot, so the next footfall is a whole stride on, as PlayerFootsteps' landing step leaves it.
 */
export class StrideClock {
  constructor() { this.footfalls = 0; this.frac = 0; this._onFeet = true; }
  /** One step of the motor at `travelSpeed` (m/s) over `dt`; answers the footfalls it crossed. */
  advance(travelSpeed, dt, onFeet = true) {
    if (!onFeet) { this._onFeet = false; return 0; }
    if (!this._onFeet) { this._onFeet = true; this.frac = 0; }
    if (!(dt > 0) || !(travelSpeed > 0)) return 0;
    this.frac += travelSpeed * dt / STRIDE_M;
    const n = Math.floor(this.frac);
    if (n > 0) { this.footfalls += n; this.frac -= n; }
    return n;
  }
}

/** The head bob's timer on the stride: a stride is half its turn, a footfall a trough of its |sin|. */
export const strideBobTimer = (stride) => Math.PI * ((stride.footfalls % 2) + stride.frac);

/** P rows (player settings): the bob's amount and its default, the pad's look acceleration. */
export const VIEW_BOB_DEFAULT = 0.6;
export const PAD_OUTER_DEADZONE = 0.95;
export const PAD_LOOK_ACCEL_MAX = 1.6;
export const PAD_LOOK_ACCEL_S = 0.4;
export const KEY_LOOK_DEG_S = 120;

/** The mount's eye: up over 0.35 s on a smoothstep and a 0.05 m settle into the saddle; down over 0.2 s and a landing. */
export const MOUNT_EYE_S = 0.35;
export const MOUNT_SETTLE_DIP = 0.05;
export const MOUNT_SETTLE_S = 0.15;
export const DISMOUNT_EYE_S = 0.2;

/** The classic horse's four frames: DFU's 0.125 s at the walk, quicker as it gallops, held to 0.08-0.25 s. */
export const HORSE_FRAME_S = 0.125;
export const HORSE_FRAME_MIN_S = 0.08;
export const HORSE_FRAME_MAX_S = 0.25;

/** Better Riding View's per-frame lerp was struck at 60 frames a second. */
export const LERP_REF_FPS = 60;

/** The swimmer: a 0.4 Hz float of 0.03 m, and the stroke's 0.48 s pulse as a 0.02 m dip. */
export const SWIM_FLOAT_HZ = 0.4;
export const SWIM_FLOAT_M = 0.03;
export const SWIM_STROKE_S = 0.48;
export const SWIM_STROKE_DIP_M = 0.02;

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
/** A grace timer that counted down by whole steps is spent, not a rounding's width alive. */
const GRACE_EPS = 1e-9;

/** The frame's share of an exponential approach at time constant `tau`, whatever the frame's length. */
export const expK = (dt, tau) => (tau > 0 && dt > 0 ? 1 - Math.exp(-dt / tau) : (dt > 0 ? 1 : 0));

/**
 * One axis slewed toward its target: the part of the way that slows the body runs at the deceleration's rate down
 * to zero (or to a smaller throw of the same sign), what is left of the frame climbs at the acceleration's rate.
 * A reversal therefore passes through zero in DECEL_S then reaches the other rail in ACCEL_S.
 */
export function slewAxis(axis, target, dt, accelS = feelMoveRow('accelS'), decelS = feelMoveRow('decelS')) {
  if (!(dt > 0) || axis === target) return axis;
  let left = dt;
  let a = axis;
  if (a !== 0 && (Math.sign(target) !== Math.sign(a) || Math.abs(target) < Math.abs(a))) {
    const stopAt = Math.sign(target) === Math.sign(a) ? target : 0;
    const gap = Math.abs(a - stopAt);
    const fall = left / decelS;
    if (gap > fall) return a - Math.sign(a) * fall;
    left -= gap * decelS;
    a = stopAt;
    if (a === target) return a;
  }
  const climb = left / accelS;
  return Math.abs(target - a) <= climb ? target : a + Math.sign(target - a) * climb;
}

/** The uphill share of the speed on a slope steeper than 45 degrees: 1 there, SLOPE_SLOW at the 70-degree limit. */
export function slopeSpeedShare(slopeDeg, slow = feelMoveRow('slopeSlow')) {
  if (!(slopeDeg > SLOPE_SLOW_FROM_DEG)) return 1;
  const u = clamp((slopeDeg - SLOPE_SLOW_FROM_DEG) / (SLOPE_SLOW_TO_DEG - SLOPE_SLOW_FROM_DEG), 0, 1);
  return 1 - (1 - slow) * (1 - Math.cos(u * Math.PI / 2));
}

/** The landing dip's depth for the fall speed it ended at (null when no speed is known: DFU's one depth). */
export function landingDipDepth(velY) {
  if (velY == null || !Number.isFinite(velY)) return LAND_DIP_FULL;
  if (velY > LAND_DIP_FROM_VY) return 0;
  const u = clamp((LAND_DIP_FROM_VY - velY) / (LAND_DIP_FROM_VY - LAND_DIP_FULL_VY), 0, 1);
  return LAND_DIP_LIGHT + (LAND_DIP_FULL - LAND_DIP_LIGHT) * u;
}

/** A hard fall's walk share, `left` seconds before the rattle ends: HARD_FALL_SHARE at the landing, back to 1. */
export function hardFallShare(left, span = feelMoveRow('hardFallRattleS')) {
  if (!(left > 0) || !(span > 0)) return 1;
  return 1 - (1 - HARD_FALL_SHARE) * clamp(left / span, 0, 1);
}

/**
 * The jump's grace: coyote time after the ground went from under the feet without a jump, and a buffered press
 * that fires on the first grounded step. Stepped with the motor's fixed step.
 */
export class JumpGrace {
  constructor() { this.coyote = 0; this.buffer = 0; this._held = false; }

  /** One step: `grounded` as the step found it, `jumping` the motor's flag, `held` the jump key. Only a press made
   *  in the air is buffered: on the ground a press is the held jump, and the bunny-hop gate stands over it. */
  step(dt, { grounded, jumping, held, coyoteS = feelMoveRow('coyoteS'), bufferS = feelMoveRow('bufferS') }) {
    const pressed = !!held && !this._held;
    this._held = !!held;
    if (grounded) this.coyote = coyoteS;
    else this.coyote = jumping ? 0 : Math.max(0, this.coyote - dt);
    this.buffer = pressed && !grounded ? bufferS : Math.max(0, this.buffer - dt);
    return pressed;
  }

  /** A jump may leave the air: the ground was under the feet within the coyote time and no jump has used it. */
  get coyoteLive() { return this.coyote > GRACE_EPS; }
  /** A press made in the air is waiting for the ground (or is the coyote's): it fires on the first step it may,
   *  and stands for the bunny-hop gate. */
  get buffered() { return this.buffer > GRACE_EPS; }
  consume() { this.coyote = 0; this.buffer = 0; }
}

/** The unit direction the keys travel along under the view's yaw (null when no key moves). */
export function travelDir(sin, cos, forward, strafe) {
  const x = sin * forward + cos * strafe;
  const z = cos * forward - sin * strafe;
  const l = Math.hypot(x, z);
  return l > 1e-9 ? [x / l, z / l] : null;
}

/** The eye's height `t` seconds into a mount (from the walk eye up to the rider's) or a dismount (back down), with
 *  the settle after it: the rider's settles into the saddle, the walker's lands. */
export function mountEyeHeight(t, mounting, from, to) {
  const span = mounting ? MOUNT_EYE_S : DISMOUNT_EYE_S;
  if (t < span) return from + (to - from) * smoothstep(0, 1, t / span);
  const u = (t - span) / MOUNT_SETTLE_S;
  if (u >= 1) return to;
  return to - (mounting ? MOUNT_SETTLE_DIP : LAND_DIP_LIGHT) * Math.sin(Math.PI * u);
}

/** How long a change of eye takes, its settle included. */
export const mountEyeSpan = (mounting) => (mounting ? MOUNT_EYE_S : DISMOUNT_EYE_S) + MOUNT_SETTLE_S;

/** The classic horse's frame time at its speed over the walk's. */
export function horseFrameTime(speed, walkSpeed) {
  if (!(speed > 0) || !(walkSpeed > 0)) return HORSE_FRAME_S;
  return clamp(HORSE_FRAME_S * (walkSpeed / speed), HORSE_FRAME_MIN_S, HORSE_FRAME_MAX_S);
}

/** A per-frame lerp struck at LERP_REF_FPS, as the share it gives a frame of `dt` (the same pull at any rate). */
export function frameLerpShare(perFrame, dt) {
  const p = clamp(perFrame, 0, 1);
  if (p >= 1) return 1;
  if (!(dt > 0) || p <= 0) return 0;
  return 1 - Math.pow(1 - p, dt * LERP_REF_FPS);
}

/** The pad's look stick past its outer dead zone: a throw at 0.95 or more is a full one. */
export function padOuter(v, outer = PAD_OUTER_DEADZONE) {
  const m = Math.abs(v);
  if (!(outer > 0) || m >= outer) return Math.sign(v) * (m > 0 ? 1 : 0);
  return v / outer;
}

/** A curved look throw this long or longer is full tilt: the outer zone's rescale lands a full throw on 1 give or take a
 *  rounding, and the two trees must agree which side of it a frame falls. */
export const FULL_TILT = 1 - 1e-9;

/** The pad's look acceleration: the full-tilt rate climbs 1x -> PAD_LOOK_ACCEL_MAX over PAD_LOOK_ACCEL_S held. */
export class LookAccel {
  constructor() { this.held = 0; }
  step(dt, fullTilt, on = true) {
    this.held = on && fullTilt ? this.held + Math.max(0, dt) : 0;
    return 1 + (PAD_LOOK_ACCEL_MAX - 1) * clamp(this.held / PAD_LOOK_ACCEL_S, 0, 1);
  }
}

/** The swimmer's eye: the float and the stroke's dip (forward, metres), `t` seconds into the swim. */
export function swimEye(t, strokeT = null) {
  const float = SWIM_FLOAT_M * Math.sin(2 * Math.PI * SWIM_FLOAT_HZ * t);
  const dip = strokeT == null || !(strokeT >= 0) || strokeT >= SWIM_STROKE_S ? 0 : SWIM_STROKE_DIP_M * Math.sin(Math.PI * strokeT / SWIM_STROKE_S);
  return { up: float, forward: dip };
}
