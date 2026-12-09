// @ts-check
// M2-8b: the horse the mod draws itself (OnGUI, IL_3744-IL_3a5d; the picture pick in Update, IL_19b7-IL_1b7d): the
// Expanded Textures ride record by kind and variant or the classic MRED CFA, the mirror by which way the horse looks,
// the rect under the screen's middle scaled by the inertia, lifted by the pitch and tipped by the slope and the fall.

import { RIDE_ARCHIVE, RIDE_RANGES, RIDING, STEERING } from './settings.js';
import { TRANSPORT } from './state.js';
import { clamp } from './vec.js';

export const NATIVE_W = 320;
export const NATIVE_H = 200;
export const SCALE_FACTOR_X = 0.8;
export const FRAMES = 4;

/** The riding picture (IL_19b7): `{ archive, record }` of Expanded Textures under a ride kind, the classic CFA
 *  otherwise; `name` is the mod's lastTextureName key. */
export function ridingPicture(s, mode) {
  if (s.rideIndex > RIDING.Vanilla) {
    const archive = RIDE_ARCHIVE + (mode === TRANSPORT.Horse ? 0 : 1);
    const [start, end] = RIDE_RANGES[s.rideIndex] ?? RIDE_RANGES[RIDING.Horse];
    const record = clamp(s.variantIndex + start, start, end);
    return { archive, record, cfa: null, name: `${archive}${record}`, frames: FRAMES };
  }
  const cfa = mode === TRANSPORT.Horse ? 'MRED00I0.CFA' : 'MRED01I0.CFA';
  return { archive: null, record: null, cfa, name: cfa, frames: FRAMES };
}

/** The animation's frame time (IL_30c2-IL_3162) and the frame step: under custom audio the gait's length times a
 *  beat's share, else an eighth of a second stretched by how far from full the throttle is. */
export function animFrameTime(st, s, gaitLength, pace, runPace) {
  if (s.customAudio && st.currentGait) return gaitLength * (st.sprint ? 0.025 : 0.05);
  return 0.125 * (2 - st.currentThrottle * runPace * pace / 1.0);
}
export function animStep(st, unscaledTime) {
  if (st.lastFrameTime === 0) { st.lastFrameTime = unscaledTime; return st.frameIndex; }
  if (unscaledTime > st.lastFrameTime + st.animFrameTime) {
    st.lastFrameTime = unscaledTime;
    st.frameIndex = st.frameIndex === 3 ? 0 : st.frameIndex + 1;
  }
  return st.frameIndex;
}

/**
 * The horse rect (OnGUI): `screen` {x,y,width,height}, `tex` {width,height}, `fov` degrees, `hudOffset` the large
 * HUD's height when it lifts the horse. Writes st.mirror; answers the rect (a negative width mirrors) or null in third
 * person.
 */
export function horseRect(st, s, { screen, tex, fov, hudOffset, thirdPerson }) {
  if (thirdPerson) return null;
  const scaleY = screen.height / NATIVE_H;
  const scaleX = scaleY * SCALE_FACTOR_X;
  const w = tex.width * scaleX / s.textureScaleFactor * st.currentInertia;
  const h = tex.height * scaleY / s.textureScaleFactor * st.currentInertia;
  const dx = w * st.angleYaw / (fov * 0.5);
  if (st.steering === STEERING.Mouse) {
    if (dx > w * 0.25) st.mirror = true;
    else if (dx < w * -0.25) st.mirror = false;
  } else if (dx > w * 0.25) st.mirror = false;
  else if (dx < w * -0.25) st.mirror = true;
  const lift = h * (0.5 + st.anglePitch / 90) + (st.currentSlopeAngle + st.currentGravityOffset) * scaleY;
  const y = screen.y + screen.height - h - hudOffset + lift;
  return st.mirror
    ? { x: screen.x + screen.width / 2 + w / 2 + dx, y, width: -w, height: h }
    : { x: screen.x + screen.width / 2 - w / 2 + dx, y, width: w, height: h };
}
