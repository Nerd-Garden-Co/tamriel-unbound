// @ts-check
// M2-8b: the picture's lean (Update, IL_2cc8-IL_2e63) and the ground's tilt (IL_1cbb-IL_1d81): the horse picture
// swells on acceleration and shrinks on braking, drops with a fall, and tips with the slope under the last stride.

import { lerp, signedAngle, rotateY } from './vec.js';

/** The inertia arm: `running` is the motor's run flag, `falling` the acrobat motor's, `moveY` the motor's vertical. */
export function inertiaFrame(st, s, inp, dt) {
  if (!s.inertia) { st.currentInertia = 1; st.currentGravityOffset = 0; return; }
  const runGain = inp.running ? 0.2 : 0;
  const d = st.currentThrottle - st.targetThrottle;
  if (d < 0) {
    st.targetInertia = 1 - (0.2 - runGain * s.inertiaStrength);
    st.currentInertia = lerp(st.currentInertia, st.targetInertia, 3 * s.inertiaSpeed * dt);
  } else if (d > 0) {
    st.targetInertia = 1 + (0.2 - runGain * s.inertiaStrength);
    st.currentInertia = lerp(st.currentInertia, st.targetInertia, 3 * s.inertiaSpeed * dt);
  } else {
    st.targetInertia = 1 - runGain * s.inertiaStrength;
    st.currentInertia = lerp(st.currentInertia, st.targetInertia, 1.5 * s.inertiaSpeed * dt);
  }
  st.targetGravityOffset = inp.falling ? 5 * s.inertiaStrength * -inp.moveY : 0;
  st.currentGravityOffset = lerp(st.currentGravityOffset, st.targetGravityOffset, 10 * s.inertiaSpeed * dt);
}

/** The slope arm: the ground normal under the rider, or null for no ground within reach; the tilt is the normal's
 *  angle from up, signed about the last stride's right-hand side, scaled by the strength. */
export function slopeFrame(st, s, groundNormal, dt) {
  if (!s.slopeFollow) { st.currentSlopeAngle = 0; return; }
  if (groundNormal) {
    const axis = rotateY(st.lastMoveVector, 90);
    st.targetSlopeAngle = signedAngle([0, 1, 0], groundNormal, axis) * s.slopeFollowStrength;
  } else st.targetSlopeAngle = 0;
  st.currentSlopeAngle = lerp(st.currentSlopeAngle, st.targetSlopeAngle, 1 * s.slopeFollowSpeed * dt);
}

/** The mouse look's pitch ceiling while astride (IL_1d5f): 45 degrees, tipped with the slope and the fall. */
export const pitchMaxLimit = (st) => 45 + st.currentSlopeAngle + st.currentGravityOffset;
