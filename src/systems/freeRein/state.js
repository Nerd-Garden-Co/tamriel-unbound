// @ts-check
// M2-8b: the rider's state as the assembly keeps it in its fields - the ctor's values, and ResetVariables (IL_178c),
// which the mod runs on mount, before and after a fast travel, on a load, on exhaustion and when another mod asks.

import { dirOfYaw } from './vec.js';

export const TRANSPORT = Object.freeze({ Foot: 0, Horse: 1, Cart: 2 });

/** The fields at construction (IL_4084) with LoadSettings' token count applied. */
export function freeReinState(s) {
  const st = {
    wasRiding: false, wasGrounded: false, lastTransportMode: TRANSPORT.Foot,
    targetYaw: 0, currentYaw: 0, yaw: 0, targetThrottle: 0, currentThrottle: 0, lastThrottle: 0,
    moveVector: [0, 0, 1], lastMoveVector: [0, 0, 1], strafeVector: [0, 0, 0],
    angleYaw: 0, anglePitch: 0, speedIndex: 1,
    colliding: false, lastTextureName: null, ridingTexture: null, frameIndex: 0, lastFrameTime: 0, animFrameTime: 0, mirror: false,
    currentGait: null, sprint: false, loop: { clip: null, playing: false, looping: false, pitch: 1, volume: 0 },
    audioRiding: false, stepSlot: 0, stepIndex: 0,
    neighTime: 0, lastCollision: 0,
    steering: s.steering, throttle: s.throttle, view: s.view,
    tokenCurrent: s.tokenMax, tokenTimer: 0, charging: null,
    staminaCurrent: 100, staminaMax: 100, staminaDrain: 0, isStaminaDrained: false,
    showChargeTimer: 0,
    targetSlopeAngle: 0, currentSlopeAngle: 0,
    targetInertia: 1, currentInertia: 1, currentGravityOffset: 0, targetGravityOffset: 0,
    rideIndexMod: -1, variantIndexMod: -1,
    modMoveSpeed: 1, modMoveAccel: 1, modMoveBrake: 1, modTurnSpeed: 1, modTurnAccel: 1, modTurnBrake: 1,
    modCartMoveSpeed: 1, modCartMoveAccel: 1, modCartMoveBrake: 1, modCartTurnSpeed: 1, modCartTurnAccel: 1, modCartTurnBrake: 1,
    modCanRun: true, modRunSpeed: 1, modTrampleAccuracy: 1, modTrampleDamage: 1,
    isTravelling: false, wasTravelling: false, isInThirdPerson: false,
  };
  return st;
}

/** ResetVariables: the throttle and the turn let go, the horse's heading set to the body's, the inertia at rest. */
export function resetVariables(st, playerYaw) {
  st.speedIndex = 1;
  st.yaw = playerYaw;
  st.targetYaw = 0;
  st.currentYaw = 0;
  st.targetThrottle = 0;
  st.currentThrottle = 0;
  st.lastThrottle = 0;
  st.currentInertia = 1;
  st.moveVector = dirOfYaw(st.yaw);
  st.lastMoveVector = st.moveVector;
}
