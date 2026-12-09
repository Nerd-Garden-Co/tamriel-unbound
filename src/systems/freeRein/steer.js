// @ts-check
// M2-8b: the horse's heading (Update, IL_1f53-IL_23f9). Two arms: with the reins in hand (Key steering, not travelling)
// the turn keys steer the horse and the view may be locked to it; with the reins let go (Mouse steering, or any travel)
// the horse follows the view and the keys sidestep when stopped or nudge the heading when moving.

import { STEERING, THROTTLE, VIEW } from './settings.js';
import { TRANSPORT } from './state.js';
import { dirOfYaw, moveTowards, clamp } from './vec.js';
import { riderHandling } from '../../player/speedPays.js';

/** The cart's turn multipliers (IL_1d94-IL_1e07): half the mod's turn numbers; the horse's are one. */
export function cartTurnMods(st, cart) {
  return cart
    ? { speed: st.modCartTurnSpeed * 0.5, accel: st.modCartTurnAccel * 0.5, brake: st.modCartTurnBrake * 0.5 }
    : { speed: 1, accel: 1, brake: 1 };
}

/** The pull back toward the view: -90 deg/s scaled by the turn speed, eased over 30 degrees of angle. */
const alignTurn = (st, s, mods, dt) => -90 * s.turnSpeed * st.modTurnSpeed * mods.speed * clamp(st.angleYaw / 30, -1, 1) * dt;

/**
 * One frame of steering. `inp`: left/right held, the centre keys, the look deltas, the cart flag, the rider's live
 * Speed when the host hands it (`riderSpeed`: its hands move the turn, its acceleration and its braking). Writes targetYaw,
 * currentYaw, yaw, strafeVector; answers the facing the mod sets on the mouse look, if any (`{ yaw, pitch }`), and
 * whether the horizontal facing was snapped to the horse (`alignView`).
 */
export function steerFrame(st, s, inp, dt) {
  const base = cartTurnMods(st, inp.cart);
  const hands = riderHandling(inp.riderSpeed);
  const mods = { speed: base.speed * hands, accel: base.accel * hands, brake: base.brake * hands };
  const out = { facing: null, alignView: false };
  st.strafeVector = [0, 0, 0];
  const reinsLetGo = st.steering === STEERING.Mouse || st.isTravelling;
  if (reinsLetGo) {
    if (inp.left || inp.right) {
      const stopped = (st.throttle === THROTTLE.Press && st.speedIndex === 1) || (st.throttle === THROTTLE.Hold && st.currentThrottle === 0 && !inp.cart);
      if (stopped) {
        st.targetYaw = Math.abs(st.angleYaw) > 1 ? alignTurn(st, s, mods, dt) : 0;
        const right = dirOfYaw(inp.playerYaw + 90);
        if (inp.left) st.strafeVector = [-right[0] * 0.25, 0, -right[2] * 0.25];
        if (inp.right) st.strafeVector = [right[0] * 0.25, 0, right[2] * 0.25];
      } else {
        st.targetYaw = Math.abs(st.angleYaw) > 31 ? alignTurn(st, s, mods, dt) : 0;
        if (inp.left && st.angleYaw > -30) st.targetYaw = -45 * s.turnSpeed * st.modTurnSpeed * mods.speed * dt;
        if (inp.right && st.angleYaw < 30) st.targetYaw = 45 * s.turnSpeed * st.modTurnSpeed * mods.speed * dt;
      }
    } else {
      st.targetYaw = Math.abs(st.angleYaw) > 1 ? alignTurn(st, s, mods, dt) : 0;
    }
    st.yaw += st.targetYaw;
    return out;
  }
  if (inp.centerViewDown) out.alignView = true;
  let ease = s.turnBraking * st.modTurnBrake * mods.brake;
  if (inp.left || inp.right) {
    if (inp.left) st.targetYaw = -90 * s.turnSpeed * st.modTurnSpeed * mods.speed * dt;
    if (inp.right) st.targetYaw = 90 * s.turnSpeed * st.modTurnSpeed * mods.speed * dt;
    ease = s.turnAcceleration * st.modTurnAccel * mods.accel;
  } else {
    st.targetYaw = 0;
  }
  if (inp.centerHorseHeld) st.targetYaw = -90 * s.turnSpeed * st.modTurnSpeed * clamp(st.angleYaw / 30, -1, 1) * dt;
  st.currentYaw = moveTowards(st.currentYaw, st.targetYaw, 3 * ease * dt);
  const applied = s.acceleration && !st.isTravelling ? st.currentYaw : st.targetYaw;
  st.yaw += applied;
  if (st.view === VIEW.Locked && st.currentYaw !== 0) {
    const yaw = inp.lookYaw + (s.acceleration ? st.currentYaw : st.targetYaw) + inp.lookX;
    const pitch = inp.lookPitch - inp.lookY;
    out.facing = { yaw, pitch };
  }
  return out;
}

export const isCartMode = (mode) => mode === TRANSPORT.Cart;
