// @ts-check
// M2-8b: the gallop (IL_27b7-IL_2ac5, TryStartCharge, ChargeCoroutine, CanRunUnlessRidingCart, ShowCharges): Token
// galloping spends a token on a timed charge and earns them back on a cooldown that stretches with the throttle;
// Stamina galloping drains a bar while running and winds the horse at nothing; Vanilla lets the run key run; None
// forbids running astride.

import { GALLOPING, THROTTLE, SPEEDS } from './settings.js';
import { TRANSPORT } from './state.js';

/** The token cooldown this frame (IL_27e3): `tokenTime + tokenTime * (-0.5 + currentThrottle)`. */
export const tokenCooldown = (st, s) => s.tokenTime + s.tokenTime * (-0.5 + st.currentThrottle);

/** TryStartCharge: a token spent on a charge; a cart cannot charge and the horse only whinnies. Answers `winded` / `charged`. */
export function tryStartCharge(st, s, mode) {
  if (st.charging || st.tokenCurrent < 1) return { winded: false, charged: false };
  if (mode === TRANSPORT.Cart) return { winded: true, charged: false };
  st.tokenCurrent--;
  st.charging = { currentTime: 0, targetTime: s.tokenDuration };
  return { winded: false, charged: true };
}

/** ChargeCoroutine's one frame: the throttle pinned open, running mode on, the token timer held at zero; the charge
 *  ends when its time is up. Answers the running-mode word the host sets. */
export function chargeFrame(st, dt) {
  if (!st.charging) return null;
  if (st.charging.currentTime < st.charging.targetTime) {
    if (st.throttle === THROTTLE.Hold) st.targetThrottle = 1;
    else st.speedIndex = SPEEDS.length - 1;
    st.tokenTimer = 0;
    st.charging.currentTime += dt;
    return true;
  }
  st.charging = null;
  return false;
}

/** The token arm of Update (IL_27b7-IL_2891). `runStarted` is the run key's press. Answers the charge's words. */
export function tokenFrame(st, s, inp, dt) {
  const out = { winded: false, charged: false };
  if (s.galloping !== GALLOPING.Token || inp.paused) return out;
  if (st.tokenCurrent < s.tokenMax && !st.charging) {
    if (st.tokenTimer > tokenCooldown(st, s)) { st.tokenCurrent++; st.tokenTimer = 0; } else st.tokenTimer += dt;
  }
  if (inp.runStarted) Object.assign(out, tryStartCharge(st, s, inp.mode));
  if (st.tokenCurrent === s.tokenMax) { if (st.showChargeTimer < s.showChargeTime) st.showChargeTimer += dt; } else st.showChargeTimer = 0;
  return out;
}

/** The stamina drain this frame (IL_28cf): running doubles the cost, a backward throttle quadruples it. */
export function staminaDrain(st, s, running) {
  const runMul = running ? 2 : 1;
  const backMul = st.currentThrottle >= 0 ? 1 : 4;
  return st.staminaMax * (0.5 * s.staminaDrainBase) * (1 - 0.5 * s.staminaDrainThrottle * Math.abs(st.currentThrottle) * backMul * runMul);
}

/** The stamina arm of Update (IL_2891-IL_2ac5). Answers `winded` (the whinny and the run let go) and `clearRun`. */
export function staminaFrame(st, s, inp, dt) {
  const out = { winded: false, clearRun: false };
  if (s.galloping !== GALLOPING.Stamina || inp.paused) return out;
  st.staminaDrain = staminaDrain(st, s, inp.running);
  st.staminaCurrent += st.staminaDrain * dt;
  if (st.staminaCurrent > st.staminaMax) st.staminaCurrent = st.staminaMax;
  else if (st.staminaCurrent < 0) {
    if (!st.isStaminaDrained) { out.winded = true; st.isStaminaDrained = true; out.clearRun = true; }
    st.staminaCurrent = 0;
  }
  if (st.isStaminaDrained && !inp.run && st.staminaCurrent > 0) st.isStaminaDrained = false;
  if (st.staminaCurrent === st.staminaMax) { if (st.showChargeTimer < s.showChargeTime) st.showChargeTimer += dt; } else st.showChargeTimer = 0;
  return out;
}

/** CanRunUnlessRidingCart (IL_0420): whether the run key may run, by the gallop mode. */
export function canRun(st, s, mode) {
  const riding = mode === TRANSPORT.Horse || mode === TRANSPORT.Cart;
  if (!st.modCanRun && riding) return false;
  if (s.galloping === GALLOPING.Token) return riding ? st.charging != null : true;
  if (s.galloping === GALLOPING.Stamina) return riding ? (st.staminaCurrent > 0 && !st.isStaminaDrained && mode !== TRANSPORT.Cart) : true;
  if (mode === TRANSPORT.Cart) return false;
  if (s.galloping === GALLOPING.Vanilla) return true;
  return !riding;
}

/** ShowCharges (IL_0270): the sprint widget hides a full bar after HideSprintTime when HideSprint is on. */
export function showCharges(st, s) {
  if (!s.showCharge) return true;
  if (s.galloping === GALLOPING.Token) return st.tokenCurrent < s.tokenMax || st.showChargeTimer < s.showChargeTime;
  if (s.galloping === GALLOPING.Stamina) return st.staminaCurrent < st.staminaMax || st.showChargeTimer < s.showChargeTime;
  return false;
}
