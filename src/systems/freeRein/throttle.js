// @ts-check
// M2-8b: the throttle (Update, IL_23f9-IL_2bee): the target by the throttle mode - held keys under Hold, a speed step
// under Press - the run and sneak keys, the balk at a creature or a tree ahead, and the eased current throttle.

import { SPEEDS, THROTTLE } from './settings.js';
import { moveTowards } from './vec.js';
import { riderHandling } from '../../player/speedPays.js';

const TOP = SPEEDS.length - 1;

/** The move multipliers (IL_2ac5): the mod's horse numbers, or the cart's with the acceleration and braking halved. */
export function moveMods(st, cart) {
  return cart
    ? { speed: st.modCartMoveSpeed, accel: st.modCartMoveAccel * 0.5, brake: st.modCartMoveBrake * 0.5 }
    : { speed: st.modMoveSpeed, accel: st.modMoveAccel, brake: st.modMoveBrake };
}

/**
 * The target throttle and the speed step off the keys. `inp`: forward/back held and started, run held, sneak held,
 * the autorun toggle, the cart flag, `aheadBlocked` (the host's ray: a creature or a standing billboard within three
 * units along the move). Answers the host words: `sneakingOff` (sneakingMode = false), `balked` (the collision clip).
 */
export function throttleKeys(st, inp) {
  const out = { sneakingOff: false, balked: false };
  if (st.throttle === THROTTLE.Hold) {
    if (inp.autorun) st.targetThrottle = SPEEDS[TOP];
    else if (inp.forward || inp.back) {
      if (inp.back && st.currentThrottle > SPEEDS[0]) st.targetThrottle = SPEEDS[0];
      else if (inp.forward && st.currentThrottle < SPEEDS[TOP]) st.targetThrottle = SPEEDS[TOP];
    } else st.targetThrottle = 0;
    if (inp.cart && st.targetThrottle < 0) st.targetThrottle = 0;
  } else {
    if (inp.backStarted && st.speedIndex > 0) st.speedIndex--;
    if (inp.forwardStarted && st.speedIndex < TOP) st.speedIndex++;
    if (inp.cart && st.speedIndex < 1) st.speedIndex = 1;
  }
  if (inp.run && !st.colliding) {
    if (st.throttle === THROTTLE.Hold) { if (st.targetThrottle >= 0) st.targetThrottle = 1; }
    else if (st.speedIndex > 0) st.speedIndex = TOP;
  }
  if (inp.sneak) {
    if (st.throttle === THROTTLE.Hold) st.targetThrottle = 0;
    else st.speedIndex = 1;
    out.sneakingOff = true;
    st.colliding = false;
  }
  const probing = st.throttle === THROTTLE.Press ? st.speedIndex !== 1 : st.currentThrottle !== 0;
  if (probing && inp.aheadBlocked) {
    out.balked = true;
    if (st.throttle === THROTTLE.Hold) st.targetThrottle = 0;
    else st.speedIndex = 1;
    st.colliding = true;
  }
  return out;
}

/** The current throttle eased toward the target (IL_2ae9-IL_2bee); under Press the target is the speed step. The
 *  rider's live Speed, when the host hands it (`inp.riderSpeed`), moves the acceleration and the braking, never the pace. */
export function throttleEase(st, s, inp, dt) {
  const base = moveMods(st, inp.cart);
  const hands = riderHandling(inp.riderSpeed);
  const m = { speed: base.speed, accel: base.accel * hands, brake: base.brake * hands };
  if (st.throttle === THROTTLE.Hold) {
    if (s.acceleration) {
      let rate = s.moveBraking * m.brake;
      if (inp.forward || inp.back || (inp.autorun && !st.colliding)) rate = s.moveAcceleration * m.accel;
      st.currentThrottle = moveTowards(st.currentThrottle, st.targetThrottle * m.speed, rate * dt);
    } else st.currentThrottle = st.targetThrottle * m.speed;
    return;
  }
  st.targetThrottle = SPEEDS[st.speedIndex];
  if (s.acceleration && !st.isTravelling) {
    const rate = st.speedIndex === 1 ? s.moveBraking * m.brake : s.moveAcceleration * m.accel;
    st.currentThrottle = moveTowards(st.currentThrottle, st.targetThrottle * m.speed, rate * dt);
  } else st.currentThrottle = st.targetThrottle * m.speed;
}
