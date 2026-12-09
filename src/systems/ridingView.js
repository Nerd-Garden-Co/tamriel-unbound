// @ts-check
// MB-U: Better Riding View 1.1.0 (Arshvir Goraya), from its IL (vendor/better-riding-view/il): the
// first-person mount rides the look - it sinks as you look up and rises to its centre as you look down, drifts with a turn
// and eases up and back down over a jump. Every number is the mod's own setting; the easings are AHEasing's, as it copied them.

import { modSetting } from './modSettings.js';
import { frameLerpShare } from '../player/feelMove.js';

export const VENDOR = 'better-riding-view';
export const betterRidingViewOn = () => modSetting(VENDOR, 'Enabled') === true;

const HALF_PI = Math.PI / 2;
/** BetterRidingViewEasing (IL_0ea4's switch order).
 *  @type {ReadonlyArray<readonly [string, (p: number) => number]>} */
export const EASINGS = Object.freeze([
  ['SineEaseIn', (p) => Math.sin((p - 1) * HALF_PI) + 1],
  ['SineEaseOut', (p) => Math.sin(p * HALF_PI)],
  ['SineEaseInOut', (p) => 0.5 * (1 - Math.cos(p * Math.PI))],
  ['QuadraticEaseOut', (p) => -(p * (p - 2))],
  ['QuadraticEaseIn', (p) => p * p],
  ['QuadraticEaseInOut', (p) => (p < 0.5 ? 2 * p * p : -2 * p * p + 4 * p - 1)],
  ['CubicEaseIn', (p) => p * p * p],
  ['CubicEaseOut', (p) => { const f = p - 1; return f * f * f + 1; }],
  ['CubicEaseInOut', (p) => { if (p < 0.5) return 4 * p * p * p; const f = 2 * p - 2; return 0.5 * f * f * f + 1; }],
  ['QuinticEaseIn', (p) => p * p * p * p * p],
  ['QuinticEaseOut', (p) => { const f = p - 1; return f * f * f * f * f + 1; }],
  ['QuinticEaseInOut', (p) => { if (p < 0.5) return 16 * p * p * p * p * p; const f = 2 * p - 2; return 0.5 * f * f * f * f * f + 1; }],
  ['CircularEaseIn', (p) => 1 - Math.sqrt(1 - p * p)],
  ['CircularEaseOut', (p) => Math.sqrt((2 - p) * p)],
  ['CircularEaseInOut', (p) => (p < 0.5 ? 0.5 * (1 - Math.sqrt(1 - 4 * p * p)) : 0.5 * (Math.sqrt(-(2 * p - 3) * (2 * p - 1)) + 1))],
  ['QuarticEaseIn', (p) => p * p * p * p],
  ['QuarticEaseOut', (p) => { const f = p - 1; return f * f * f * (1 - p) + 1; }],
  ['QuarticEaseInOut', (p) => { if (p < 0.5) return 8 * p * p * p * p; const f = p - 1; return -8 * f * f * f * f + 1; }],
  ['ExponentialEaseIn', (p) => (p === 0 ? p : Math.pow(2, 10 * (p - 1)))],
  ['ExponentialEaseOut', (p) => (p === 1 ? p : 1 - Math.pow(2, -10 * p))],
  ['ExponentialEaseInOut', (p) => (p === 0 || p === 1 ? p : (p < 0.5 ? 0.5 * Math.pow(2, 20 * p - 10) : -0.5 * Math.pow(2, -20 * p + 10) + 1))],
  ['Linear', (p) => p],
]);
export const EASING_NAMES = Object.freeze(EASINGS.map(([n]) => n));
/** Interpolate: an index past the table is Linear. */
export const interpolate = (p, index) => (EASINGS[index] ?? EASINGS[EASINGS.length - 1])[1](p);

export const normalizeValue = (v, min, max) => (v - min) / (max - min);
export const valueFromNormalize = (n, min, max) => min + n * (max - min);
export const normalizeTo180 = (a) => (a > 180 ? a - 360 : a);
/** GetYRotationDifference (IL_069c). */
export function yawDifference(prevDeg, nowDeg) {
  let d = prevDeg - nowDeg;
  if (d > 180) d -= 360;
  else if (d < -180) d += 360;
  return d;
}

/** LoadSettings (IL_02cd): the mod's keys in the law's names; the lerp slider reads over a hundred. */
export const DEFAULTS = Object.freeze({
  verticalPositioning: true, centerPos: 0, centerAngle: -10, downPos: -570, downAngle: 40,
  dynamicJumping: true, maxJumpHeight: 50, randomRange: 0.4, jumpUpTime: 0.5, jumpDownTime: 0.5, easingUp: 16, easingDown: 1,
  horizontalPos: 0, lerpStrength: 8,
});
export function readRidingViewSettings(read = modSetting) {
  const v = (k, d) => { const x = read(VENDOR, k); return x === undefined || x === null ? d : x; };
  return Object.freeze({
    verticalPositioning: v('VerticalPositioning.VerticalPositioning', DEFAULTS.verticalPositioning) === true,
    centerPos: Number(v('VerticalPositioning.HorseCenterPosition', DEFAULTS.centerPos)),
    centerAngle: Number(v('VerticalPositioning.HorseCenterAngle', DEFAULTS.centerAngle)),
    downPos: Number(v('VerticalPositioning.HorseDownPosition', DEFAULTS.downPos)),
    downAngle: Number(v('VerticalPositioning.HorseDownAngle', DEFAULTS.downAngle)),
    dynamicJumping: v('DynamicJumping.DynamicHorseJumping', DEFAULTS.dynamicJumping) === true,
    maxJumpHeight: Number(v('DynamicJumping.MaxJumpHeight', DEFAULTS.maxJumpHeight)),
    randomRange: Number(v('DynamicJumping.RandomJumpHeightRange', DEFAULTS.randomRange)),
    jumpUpTime: Number(v('DynamicJumping.JumpUpTime', DEFAULTS.jumpUpTime)),
    jumpDownTime: Number(v('DynamicJumping.JumpDownTime', DEFAULTS.jumpDownTime)),
    easingUp: Number(v('DynamicJumping.JumpUpEasing', DEFAULTS.easingUp)),
    easingDown: Number(v('DynamicJumping.JumpDownEasing', DEFAULTS.easingDown)),
    horizontalPos: Number(v('HorizontalPositioning.HorseHorizontalPosition', DEFAULTS.horizontalPos)),
    lerpStrength: Number(v('HorizontalPositioning.LerpStrength', DEFAULTS.lerpStrength)) / 100,
  });
}

/** GetHorseTextureOffset (IL_0778): the camera's pitch, clamped between the two angles, maps the two positions. */
export function textureOffset(cameraEulerX, s) {
  const cam = Math.min(Math.max(-normalizeTo180(cameraEulerX), s.centerAngle), s.downAngle);
  return valueFromNormalize(normalizeValue(cam, s.centerAngle, s.downAngle), s.centerPos, s.downPos);
}

/** GetMaxHorseJumpHeight (IL_0720), the mod's own argument order kept: the roll is the floor, the range the weight. */
export function maxJumpHeight(s, roll) {
  if (s.randomRange === 1) return s.maxJumpHeight;
  const a = valueFromNormalize(s.randomRange, s.centerPos, s.maxJumpHeight);
  return Math.ceil(valueFromNormalize(a, roll, s.maxJumpHeight));
}

const TWEEN = Object.freeze({ None: 0, Up: 1, Down: 2 });

/** The mount's per-frame state: EnteredRiding (IL_06de) seeds it. */
export function ridingViewState(s, yawDeg = 0) {
  return {
    tween: TWEEN.None, current: 0, elapsed: 0, onGround: true, prevYaw: yawDeg, prevOnFoot: true,
    horizontal: s.lerpStrength < 1 ? s.horizontalPos : s.horizontalPos, maxRandom: s.maxJumpHeight, offsetY: s.centerPos,
  };
}

function tweenUp(st, s, pitch, height) {
  const start = textureOffset(pitch, s);
  const target = Math.min(s.centerPos, start + height);
  if (st.elapsed > s.jumpUpTime) st.elapsed = s.jumpUpTime;
  st.current = valueFromNormalize(interpolate(normalizeValue(st.elapsed, 0, s.jumpUpTime), s.easingUp), start, target);
  return Math.min(s.centerPos, st.current);
}
function tweenDown(st, s, pitch) {
  const start = st.current;
  const target = textureOffset(pitch, s);
  if (st.elapsed > s.jumpDownTime) st.elapsed = s.jumpDownTime;
  st.current = valueFromNormalize(interpolate(normalizeValue(st.elapsed, 0, s.jumpDownTime), s.easingDown), start, target);
  return Math.min(s.centerPos, st.current);
}

/**
 * LateUpdate (IL_08e0), the law half: the frame's facts in, the sprite's offsets out. `pitch`/`yaw` are the camera's
 * Euler degrees as Unity gives them, `roll` the jump height's draw, `dt` the frame.
 * @returns {{ offsetY: number, horizontal: number }}
 */
export function ridingViewStep(st, s, { onFoot = false, pitch = 0, yaw = 0, jumping = false, falling = false, dt = 0, roll = 0.5 }) {
  if (st.prevOnFoot && !onFoot && s.lerpStrength < 1) { st.prevYaw = yaw; st.horizontal = s.horizontalPos; }
  st.prevOnFoot = onFoot;
  if (onFoot) return { offsetY: st.offsetY, horizontal: st.horizontal };
  if (s.lerpStrength < 1) {
    const diff = yawDifference(st.prevYaw, yaw);
    st.prevYaw = yaw;
    st.horizontal += diff;
    st.horizontal += (s.horizontalPos - st.horizontal) * frameLerpShare(s.lerpStrength, dt);   // the mod's per-frame pull, the same at any frame rate
  } else { st.prevYaw = yaw; st.horizontal = s.horizontalPos; }
  if (!s.verticalPositioning) { st.offsetY = s.centerPos; return { offsetY: st.offsetY, horizontal: st.horizontal }; }
  if (s.dynamicJumping) {
    if (st.onGround && (jumping || falling)) { st.maxRandom = maxJumpHeight(s, roll); st.tween = TWEEN.Up; st.onGround = false; st.elapsed = 0; }
    else if (!st.onGround && !jumping && !falling) { st.tween = TWEEN.Down; st.onGround = true; st.elapsed = 0; }
  }
  if (st.tween === TWEEN.None) { st.offsetY = textureOffset(pitch, s); return { offsetY: st.offsetY, horizontal: st.horizontal }; }
  st.elapsed += dt;
  if (st.tween === TWEEN.Up) st.offsetY = tweenUp(st, s, pitch, st.maxRandom);
  else {
    st.offsetY = tweenDown(st, s, pitch);
    if (st.elapsed >= s.jumpDownTime) st.tween = TWEEN.None;
  }
  return { offsetY: st.offsetY, horizontal: st.horizontal };
}

/** OnGUI (IL_0bd0): the classic rect with the two offsets - the horizontal in screen pixels, the vertical lifting the
 *  bottom edge; `hudOffset` is the large HUD's height when it is docked under the horse. */
export function ridingViewRect(screen, art, { offsetY, horizontal }, hudOffset = 0) {
  const scaleY = screen.height / 200;
  const scaleX = scaleY * 0.8;
  const w = art.width * scaleX;
  const h = art.height * scaleY;
  const lift = hudOffset + offsetY;
  return { x: (screen.x ?? 0) + screen.width / 2 - w / 2 + horizontal, y: (screen.y ?? 0) + screen.height - h - lift, w, h };
}
