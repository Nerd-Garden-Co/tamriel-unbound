// @ts-check
// M2-3: Tome of Battle's FEEDBACK - what a blow does besides its number: a parry stops a cleave
// (OnAttackDamageCalculated rva=85c0), a foe that shrugged a blow off dodges visibly (DodgeEnemy rva=8698 and its
// coroutine rva=e7b0) or stands paused (PauseEnemy rva=8862, rva=e97c), a player struck is shoved (KnockbackPlayer
// rva=8938, rva=eb8c), a foe that failed its saving throw is shoved (OnSavingThrow rva=8674, HurtEnemy rva=88b8).
import { T } from './tobTunables.js';
import { WS, WT_BOW } from './tobReach.js';

/** OnAttackDamageCalculated's decision for one blow: `attacker`/`target` are 'player' or a foe row { parrySounds,
 *  behaviour }; `damage` the calc's answer; `weaponType` the screen weapon's. */
export function blowFeedback({ attackerIsPlayer, targetIsPlayer, parrySounds = false, damage, weaponType }, tun = null) {
  const out = { abortCleave: false, dodge: false, pause: false, knockbackPlayer: false };
  if (attackerIsPlayer && T(tun, 'tob.hitDetection.parriesPreventCleave') > 0 && damage < 1 && weaponType !== WT_BOW && parrySounds) out.abortCleave = true;
  if (!targetIsPlayer) {
    if (damage < 1) {
      if (T(tun, 'tob.feedback.visibleEnemyDodges') > 0 && !parrySounds) out.dodge = true;
      if (T(tun, 'tob.feedback.pauseEnemyParries') > 0 && parrySounds) out.pause = true;
    }
  } else if (T(tun, 'tob.feedback.knockbackPlayerOnHit') > 0) out.knockbackPlayer = true;
  return out;
}

const v = (x, y, z) => [x + 0, y + 0, z + 0];   // `+ 0` folds a -0 away: the pins compare the numbers as written
const add = (a, b) => v(a[0] + b[0], a[1] + b[1], a[2] + b[2]);
const sub = (a, b) => v(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mul = (a, k) => v(a[0] * k, a[1] * k, a[2] * k);
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a); return l > 0 ? mul(a, 1 / l) : v(0, 0, 0); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Quaternion.Euler(0, deg, 0) * v: a turn about the up axis. */
const yawed = (a, deg) => { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return v(a[0] * c + a[2] * s, a[1], -a[0] * s + a[2] * c); };
const sign = (x) => (x >= 0 ? 1 : -1);

/** DodgeEnemy: away from the attacker on the level, turned by the player's swing (a down strike / thrust 90 degrees
 *  to the attacker's right-hand side of the foe, a down-left / down-right 67.5, a left / right 45; a foe's own blow
 *  67.5), a walker's way pitched down; the dodge runs 0.2 s at 10 m/s x DodgeDistanceScale, the foe's AI off and its
 *  sprite frozen on its hurt frame. `behaviour` = the foe's MobileEnemy.Behaviour (1..3 fly / swim / spectral keep the level). */
export function dodgeEnemy({ attackerPos, attackerForward, targetPos, attackerIsPlayer, swingState, behaviour }, tun = null) {
  const right = yawed(attackerForward, 90);
  let dir = norm(sub(targetPos, attackerPos));
  dir = v(dir[0], 0, dir[2]);
  const side = dot(norm(right), norm(dir));
  let deg = 67.5;
  if (attackerIsPlayer) {
    if (swingState === WS.StrikeDown || swingState === WS.StrikeUp) deg = 90;
    else if (swingState === WS.StrikeDownLeft || swingState === WS.StrikeDownRight) deg = 67.5;
    else deg = 45;
  }
  dir = yawed(dir, sign(side) * deg);
  if (!(behaviour >= 1 && behaviour <= 3)) dir = norm(add(v(0, -1, 0), norm(dir)));
  return { direction: dir, seconds: 0.2, speed: 10 * T(tun, 'tob.feedback.dodgeDistanceScale'), freezeAnims: true, motorOff: true };
}
/** PauseEnemy: a second x PauseDurationScale frozen in place on the hurt frame, the AI off, the foe put back where it stood each frame. */
export const pauseEnemy = (tun = null) => ({ seconds: 1.0 * T(tun, 'tob.feedback.pauseDurationScale'), freezeAnims: true, motorOff: true, holdPosition: true });

/** KnockbackPlayer: the shove away from the foe, 10 x damage/maxHealth strong for 1 x damage/maxHealth seconds (each x its
 *  scale), its strength over the time the smootherstep t^3 (t (6t - 15) + 10), on the motor's horizontal / forward force. */
export function knockbackPlayer({ playerPos, foePos, damage, maxHealth }, tun = null) {
  const share = damage / Math.max(1, maxHealth);
  return { direction: norm(sub(playerPos, foePos)), magnitude: 10 * share * T(tun, 'tob.feedback.playerKnockbackScale'), duration: 1 * share * T(tun, 'tob.feedback.playerKnockbackDuration') };
}
/** The shove's strength at `time` seconds LEFT of `duration`: Mathf's smootherstep of t = left / duration. */
export function knockbackEase(timeLeft, duration) {
  const t = duration > 0 ? timeLeft / duration : 0;
  return t * t * t * (t * (6 * t - 15) + 10);
}
/** One frame of the shove in the player's own frame: the forces the motor takes (x: strafe, z: forward). */
export function knockbackFrame(k, timeLeft, localDirection) {
  const ease = knockbackEase(timeLeft, k.duration);
  const d = mul(norm(localDirection), k.magnitude);
  return { horizontal: d[0] * ease, vertical: d[2] * ease, ease };
}
/** OnSavingThrow -> HurtEnemy: a foe that took a spell's damage is shoved back the way it faces, 125 x KnockbackScale fast, a tenth of a unit. */
export function hurtEnemy({ foeForward, damage }, tun = null) {
  if (!(T(tun, 'tob.feedback.savingThrowKnockback') > 0) || !(damage > 0)) return null;
  const back = v(-foeForward[0], 0, -foeForward[2]);
  return { knockbackSpeed: 125 * T(tun, 'tob.feedback.knockbackScale'), knockbackDirection: mul(norm(back), 0.1) };
}
