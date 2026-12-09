// @ts-check
// M2-3: Tome of Battle's ATTACK INPUT CONTROLLER - the attack section of LateUpdate (il rva=6548, from
// CanAttack at IL_5053), CanAttack (rva=7ad4) and TrackMouseAttack (rva=9e2c) with its Gesture (rva=e4b8): what one held
// attack key becomes under each MeleeMode - the mouse gesture with the look damped (Vanilla), a cycle of strokes
// (Hold To Attack), the stroke the movement keys name (Movement), the stroke the pace names (Speed) - and the combo
// count a swing within the window keeps. Pure: the host hands in the frame's inputs and the rig's state.
import { T } from './tobTunables.js';
import { WT_BOW, WT_MELEE, WT_WERECREATURE } from './tobReach.js';
import { MD } from './tobDualWield.js';
import { MAX_GESTURE_SECONDS } from '../../characters/weaponStates.js';

export const MODE_VANILLA = 0, MODE_HOLD = 1, MODE_MOVEMENT = 2, MODE_SPEED = 3;

/** CanAttack: nothing in the way of a swing. */
export function canAttack(f) {
  if (f.paused || !(f.health > 0) || f.paralyzed || f.climbing || f.readySpell || f.castingAnim) return false;
  if (f.cursorActive && f.hudMouseOver) return false;
  if (f.blockHoldInput || f.sheathed) return false;
  if (f.usingRightHand && f.equipCountdownRight > 0) return false;
  if (!f.usingRightHand && f.equipCountdownLeft > 0) return false;
  if (f.poleFighting && f.offHandAttacking) return false;
  return true;
}

/** DFU's Gesture over the mod's own (Add, Clear, TravelDist): a trail of timestamped deltas, their sum and travel. */
export const startGesture = () => ({ points: [], sum: [0, 0], travel: 0 });
export function gestureAdd(g, dx, dy, now, maxAge = MAX_GESTURE_SECONDS) {
  g.points = g.points.filter((p) => now - p.t <= maxAge);
  g.sum = g.points.reduce((s, p) => [s[0] + p.dx, s[1] + p.dy], [0, 0]);
  g.travel = g.points.reduce((s, p) => s + Math.hypot(p.dx, p.dy), 0);
  g.points.push({ t: now, dx, dy });
  g.sum = [g.sum[0] + dx, g.sum[1] + dy];
  g.travel += Math.hypot(dx, dy);
  return [...g.sum];
}
export const gestureClear = (g) => { g.points = []; g.sum = [0, 0]; g.travel = 0; };

/** TrackMouseAttack's angle table: the gesture's angle in degrees (0..360) by 15-degree slots - Right at the ends, Up
 *  across the top half, Left about 180, DownLeft, Down, DownRight across the bottom; no diagonal upward stroke exists. */
export function gestureDirection(angleDeg) {
  let a = angleDeg;
  if (a < 0) a += 360;
  const slot = Math.ceil(a / 15);
  if (slot <= 1 || slot === 24) return MD.Right;
  if (slot <= 11) return MD.Up;
  if (slot <= 13) return MD.Left;
  if (slot <= 17) return MD.DownLeft;
  if (slot <= 19) return MD.Down;
  if (slot <= 23) return MD.DownRight;
  return MD.None;
}

/**
 * TrackMouseAttack, one frame: the frame's mouse deltas into the trail; a joystick swings once per push past 0.4 and
 * must come home; under the threshold (travel / the screen's longest side < AttackThreshold) nothing; else the sum's
 * direction, the trail cleared.
 */
export function trackMouseAttack(st, { dx, dy, now, controller = false, longestDim, attackThreshold }) {
  const sum = gestureAdd(st.gesture, dx, dy, now);
  if (controller) {
    const centred = Math.abs(dx) <= 0.4 && Math.abs(dy) <= 0.4;
    if (st.joystickSwungOnce || centred) { if (centred) st.joystickSwungOnce = false; return MD.None; }
  }
  if (st.gesture.travel / longestDim < attackThreshold) return MD.None;
  st.joystickSwungOnce = true;
  const angle = (Math.atan2(sum[1], sum[0]) * 180) / Math.PI;
  const dir = gestureDirection(angle);
  gestureClear(st.gesture);
  return dir;
}

export const startAttackInput = () => ({ swingCount: 0, swingTimer: 0, gesture: startGesture(), joystickSwungOnce: false, blockHoldInput: false });

/** Hold To Attack: 8, 7, 6, 5, 4, 3 in turn (down-right round to up-right), then from 8 again. */
export function holdDirection(st) {
  let d = 8 - st.swingCount;
  if (d < 3) { d = 8; st.swingCount = 0; }
  return d;
}
/** Movement: strafing alone strikes sideways, the second of two the other way; forward or back alone strikes up; both or neither down. */
export function movementDirection(st, { horizontal, vertical }) {
  if (Math.abs(horizontal) > 0 && Math.abs(vertical) === 0) {
    /** @type {number} */ let d = MD.Left;
    if (horizontal < 0) d = MD.Right;
    if (st.swingCount % 2 !== 0) d = d === MD.Left ? MD.Right : MD.Left;
    return d;
  }
  if (vertical !== 0 && Math.abs(horizontal) === 0) return MD.Up;
  return MD.Down;
}
/** Speed: with the run key down, sideways strokes that alternate (slow: left / right; fast: down-left / down-right,
 *  mirrored for the left hand and for a flipped sprite); without it, a runner strikes down when slow and up when
 *  fast, a walker up. */
export function speedDirection(st, { runHeld, running, lessThanHalfSpeed, usingRightHand, flipHorizontal }) {
  if (!runHeld) {
    if (running) return lessThanHalfSpeed ? MD.Down : MD.Up;
    return MD.Up;
  }
  const alt = st.swingCount % 2 !== 0;
  const pick = (a, b) => (alt ? b : a);
  if (usingRightHand) {
    if (lessThanHalfSpeed) return flipHorizontal ? pick(MD.Right, MD.Left) : pick(MD.Left, MD.Right);
    return flipHorizontal ? pick(MD.DownRight, MD.DownLeft) : pick(MD.DownLeft, MD.DownRight);
  }
  if (lessThanHalfSpeed) return flipHorizontal ? pick(MD.Left, MD.Right) : pick(MD.Right, MD.Left);
  return flipHorizontal ? pick(MD.DownLeft, MD.DownRight) : pick(MD.DownRight, MD.DownLeft);
}

/**
 * The attack section of LateUpdate for one frame. `f` carries the frame: the key, the weapon, the motor's words, the
 * mouse. Answers the direction to swing (0 none) and what the look's sensitivity should be scaled by this frame
 * (Vanilla mode's dampen while the key is held on a melee weapon). The rig then hands the direction to the dual-wield
 * plan, the polearm plan or the screen weapon (tobDualWield.js).
 */
export function attackInputFrame(st, f, tun = null) {
  const out = { direction: /** @type {number} */ (MD.None), lookScale: 1, drawTimerReset: false };
  const mode = T(tun, 'tob.controls.meleeMode');
  const dampen = f.viewDampen ?? 1;
  if (mode === MODE_VANILLA && dampen < 1 && f.weaponType !== WT_BOW && f.keyHeld) out.lookScale = dampen;
  if (f.attacking) { st.swingTimer = 0; return out; }
  if (!canAttack(f) || f.blockHoldInputUI) { if (mode === MODE_VANILLA) gestureClear(st.gesture); return out; }
  if (st.swingTimer < T(tun, 'tob.swingTime')) st.swingTimer += f.dt; else st.swingCount = 0;
  if (!f.keyHeld) { if (mode === MODE_VANILLA) gestureClear(st.gesture); return out; }
  if (f.weaponType === WT_BOW) {
    if (f.reloaded) { if (f.bowDrawback) { out.direction = MD.Up; out.drawTimerReset = true; } else out.direction = MD.Down; }
    return out;
  }
  if (mode === MODE_SPEED) out.direction = speedDirection(st, f);
  else if (mode === MODE_MOVEMENT) out.direction = movementDirection(st, f);
  else if (mode === MODE_HOLD) out.direction = holdDirection(st);
  else {
    if (dampen < 1) out.lookScale = dampen;
    out.direction = trackMouseAttack(st, f);
  }
  st.swingCount += 1;
  return out;
}

/** What follows a direction: the dual-wield or polearm plan, else the screen weapon's own stroke; the unarmed guard on a Left. */
export const unarmed = (weaponType) => weaponType === WT_MELEE || weaponType === WT_WERECREATURE;
