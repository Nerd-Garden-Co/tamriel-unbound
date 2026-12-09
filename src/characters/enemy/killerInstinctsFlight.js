// M2-2: Killer Instincts' three flights - ChargeAttack, LeapAttack, BackDash - as the coroutines run them,
// one frame a step over a probe the host supplies (the floor under a point, a cast along a segment). The foe's position
// is the controller CENTRE (DFU's transform.position); the host moves the capsule to what `pos` says and freezes or
// frees the sprite as `freezeAnims` says.
import { foeSpeed, flies, DUST_ARCHIVE } from './killerInstincts.js';

export const WINDUP_SECONDS = 0.2;
export const ANIM_FREE_TAIL_SECONDS = 0.25;
export const ENHANCED_AI_AIM = 0.75;
export const GROUND_PROBE_UP = 2;
export const GROUND_PROBE_DOWN = 1;
export const MOTOR_GROUND_RAY = 16;
export const FLY_RANGE_BONUS = 1.5;
export const CHARGE_DUST = Object.freeze({ scale: 1, fps: 15 });
export const LEAP_DUST = Object.freeze({ scale: 2, fps: 10 });
export const STATE_PRIMARY_ATTACK = 1;
export const STATE_RANGED_ATTACK1 = 4;
export const STATE_RANGED_ATTACK2 = 6;
export const CITY_WATCH_ID = 146;
export const GENDER_FEMALE = 2;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a); return l > 0 ? mul(a, 1 / l) : [0, 0, 0]; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dist = (a, b) => len(sub(a, b));

/** FindGroundPosition: a ray from two units above the point, three down; a solid (non-trigger) hit is the floor. */
export const groundUnder = (probe, p) => {
  const hit = probe.ground ? probe.ground([p[0], p[1] + GROUND_PROBE_UP, p[2]], GROUND_PROBE_UP + GROUND_PROBE_DOWN) : null;
  return hit ? [hit[0], hit[1], hit[2]] : [p[0], p[1], p[2]];
};
/** EnemyMotor.FindGroundPosition(16): the motor's own floor under the centre, the point itself without one. */
export const motorGround = (probe, p) => {
  const hit = probe.motorGround ? probe.motorGround(p, MOTOR_GROUND_RAY) : null;
  return hit ? [hit[0], hit[1], hit[2]] : [p[0], p[1], p[2]];
};

/** The cry at the launch: a class foe's combat voice (the watch and a female foe by their gender), a monster's attack sound. */
export function launchCry(foe) {
  if (foe.entityType === 5) return { voice: true, male: !(foe.gender === GENDER_FEMALE || foe.mobileId === CITY_WATCH_ID) };
  return { voice: false, sound: foe.attackSound };
}

/** The dash's sprite state: RangedAttack2 with both ranged attacks, RangedAttack1 with the first alone and no magic, else none. */
export function dashState(foe) {
  if (!foe.hasRangedAttack1) return null;
  if (foe.hasRangedAttack2) return STATE_RANGED_ATTACK2;
  return foe.castsMagic ? null : STATE_RANGED_ATTACK1;
}

/**
 * DoChargeAttack / DoLeapAttack / DoBackDash: the state a maneuver begins in. `foe`: liveSpeed, behaviour, levitating,
 * height (the controller's), entityType, gender, mobileId, attackSound, the ranged flags; `settings` readKiSettings'.
 */
export function startManeuver(kind, foe, settings) {
  const flying = flies(foe.behaviour, foe.levitating);
  const base = foeSpeed(foe.liveSpeed);
  if (kind === 'charge') return { kind, phase: 'windup', timer: 0, speed: base * settings.chargeSpeedMult, maxRange: settings.chargeDistanceMax + settings.chargeRangeMax, flying, state: STATE_PRIMARY_ATTACK, startup: settings.chargeStartupDuration, dustClock: 0 };
  if (kind === 'leap') return { kind, phase: 'windup', timer: 0, speed: base * settings.jumpSpeedMult, maxRange: settings.jumpDistanceMax + settings.jumpRangeMax, flying, state: STATE_PRIMARY_ATTACK, startup: settings.jumpStartupDuration, dustClock: 0 };
  return { kind: 'dash', phase: 'aim', timer: 0, speed: base * settings.dashSpeedMult, maxRange: 0, flying, state: dashState(foe), startup: 0, dustClock: 0 };
}

/**
 * One frame. `snap`: dt, health, knockbackSpeed, selfPos (centre), targetPos, predictedTargetPos, enhancedAi, meleeDistance,
 * height (controller). `probe`: ground(p, down) -> point|null; blocked(from, to, radius) -> bool (a solid, non-trigger
 * collider that is not the target's own); motorGround(p, ray) -> point|null. Answers the orders of the frame.
 */
export function stepManeuver(st, snap, probe, settings) {
  const out = { state: st, pos: null, forward: null, freezeAnims: null, spriteState: null, knockbackSpeed: snap.knockbackSpeed, strike: false, dust: null, cry: false, done: false, ground: false };
  const s = { ...st };
  if (s.phase === 'windup') {
    if (s.timer === 0) out.spriteState = s.state;
    s.timer += snap.dt;
    if (s.timer < WINDUP_SECONDS) { out.state = s; return out; }
    s.phase = 'aim'; s.timer = 0;
  }
  if (s.phase === 'aim') {
    if (s.kind === 'dash') { if (s.state != null) out.spriteState = s.state; return launch(s, snap, probe, settings, out); }
    if (s.timer < s.startup) {
      out.freezeAnims = true;
      out.forward = norm(sub(snap.targetPos, snap.selfPos));
      s.timer += snap.dt;
      out.state = s; return out;
    }
    return launch(s, snap, probe, settings, out);
  }
  if (s.phase === 'flight') return fly(s, snap, probe, settings, out);
  out.done = true; return out;
}

function launch(s, snap, probe, settings, out) {
  out.cry = true;
  const self = snap.selfPos;
  const reach = snap.meleeDistance;
  s.start = [self[0], self[1], self[2]];
  let target;
  if (s.kind === 'dash') {
    const away = norm(sub(self, snap.targetPos));
    target = groundUnder(probe, add(self, mul(away, reach * 2)));
    target = add(target, [0, snap.height / 2, 0]);
    s.height = Math.abs(target[1] - s.start[1]) + 1;
  } else {
    const aim = lerp(snap.predictedTargetPos ?? snap.targetPos, snap.targetPos, snap.enhancedAi ? ENHANCED_AI_AIM : 1);
    const dir = norm(sub(aim, self));
    if (s.kind === 'charge') {
      target = add(aim, mul(dir, reach));
      if (s.flying) s.maxRange += settings.movementFlyHeight * FLY_RANGE_BONUS;
      const line = norm(sub(target, s.start));
      if (len(sub(target, s.start)) > reach * s.maxRange) target = add(s.start, mul(line, reach * s.maxRange));
      if (!s.flying) target = groundUnder(probe, target);
      out.forward = line;
      target = add(target, [0, snap.height * (s.flying ? 0.75 : 0.5), 0]);
    } else {
      target = sub(aim, mul(dir, reach / 2));
      const line = norm(sub(target, s.start));
      target = len(sub(target, s.start)) > reach * s.maxRange ? groundUnder(probe, add(s.start, mul(line, reach * s.maxRange))) : groundUnder(probe, target);
      out.forward = line;
      s.height = Math.abs(target[1] - s.start[1]) + 1;
      target = add(target, [0, s.flying ? snap.height : snap.height / 2, 0]);
      out.dust = { at: sub(self, [0, snap.height / 2, 0]), ...LEAP_DUST, archive: DUST_ARCHIVE };
    }
  }
  s.target = target;
  s.hasAttacked = false;
  s.time = dist(self, target) / s.speed;
  s.timer = 0;
  s.dustClock = 0;
  s.phase = 'flight';
  out.state = s;
  return fly(s, snap, probe, settings, out);
}

function fly(s, snap, probe, settings, out) {
  if (snap.health < 1) return end(s, snap, probe, out, false);
  if (snap.knockbackSpeed > 0) out.knockbackSpeed = 0;
  if (s.kind !== 'dash' && dist(snap.selfPos, snap.targetPos) <= snap.meleeDistance && !s.hasAttacked) {
    s.hasAttacked = true; out.strike = true;
    return end(s, snap, probe, out, true);
  }
  if (s.timer > s.time) return end(s, snap, probe, out, true);
  let t = s.timer / s.time;
  let next;
  if (s.kind === 'charge') {
    t *= t;
    out.freezeAnims = s.time - s.timer > ANIM_FREE_TAIL_SECONDS;
    next = lerp(s.start, s.target, t);
  } else {
    if (s.kind === 'leap') out.freezeAnims = s.time - s.timer > ANIM_FREE_TAIL_SECONDS;
    next = lerp(s.start, s.target, t);
    const arc = t > 0.5 ? 1 - t : t;
    next = add(next, [0, s.height * arc, 0]);
  }
  const radius = s.kind === 'dash' ? 0 : snap.radius / 4;
  if (probe.blocked && probe.blocked(snap.selfPos, next, radius, s.kind === 'charge' ? snap.height / 4 : 0)) return end(s, snap, probe, out, true);
  out.pos = next;
  if (s.kind === 'charge') {
    if (s.dustClock > settings.vfxChargeInterval) {
      if (!s.flying) out.dust = { at: sub(snap.selfPos, [0, snap.height / 2, 0]), ...CHARGE_DUST, archive: DUST_ARCHIVE };
      s.dustClock = 0;
    } else s.dustClock += snap.dt;
  }
  s.timer += snap.dt;
  out.state = s;
  return out;
}

/** The flight's end: a grounded live foe set on the motor's floor, the skill and melee timers reset, the motor freed. */
function end(s, snap, probe, out, landed) {
  s.phase = 'done';
  out.state = s; out.done = true;
  out.freezeAnims = false;
  if ((s.kind === 'dash' || !s.flying) && snap.health > 0 && landed) {
    const g = motorGround(probe, snap.selfPos);
    out.pos = [g[0], g[1] + snap.height / 2, g[2]];
    out.ground = true;
    if (s.kind === 'leap') out.dust = { at: sub(snap.selfPos, [0, snap.height / 2, 0]), ...LEAP_DUST, archive: DUST_ARCHIVE };
  }
  return out;
}
