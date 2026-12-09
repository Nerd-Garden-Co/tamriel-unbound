// M2-2: Killer Instincts 1.2.1 - the maneuver law off the IL (vendor/killer-instincts/il/
// Killer_Instincts.il.txt): DynamicEnemies' tables and settings, DynamicEnemyMotor.TakeAction's decision over DFU's own,
// the skill cooldown, and the movement override that runs after DFU's TakeAction. The flights are
// killerInstinctsFlight.js. Pure: the host hands a snapshot and gets a verdict; the Rust twin replays the same pins.

export const KILLER_INSTINCTS_VENDOR = 'killer-instincts';
export const DUST_ARCHIVE = 112398;
export const DUST_FRAMES = 8;
export const SPELL_COMBAT_CHAMELEON = 1000;
export const SPEED_WALK_BASE = 150;
export const SPEED_UNIT = 0.025;
export const PITCH_LEAP_DEG = 15;
export const DASH_CHANCE = 0.8;
export const AQUATIC_WATER_UNIT = 0.025;
export const NO_WATER_LEVEL = 10000;
export const FLY_INSIDE_SPOT_SECONDS = 3;
export const RETREAT_PACE = 2;
export const SKILL_MISS_HALVING = 0.5;

// DynamicEnemies' six tables as its constructor fills them (the ids at and past 256 are Daggerfall Enemy Expansion's -
// those foes are parked with dex and never stand, so the rows are inert; the table is the mod's, kept whole).
export const ENEMIES_PREFER_RANGED = Object.freeze([1, 32, 33, 128, 130, 133, 137, 139, 140, 141, 142, 394]);
export const ENEMIES_CAN_JUMP_ATTACK = Object.freeze([133, 134, 135, 136, 137, 138, 139, 140, 141, 142, 143, 0, 5, 6, 9, 22, 27, 28, 30, 31,
  256, 258, 261, 262, 263, 264, 267, 269, 271, 272, 276, 277, 280, 282, 287, 288, 390, 394, 395]);
export const ENEMIES_CAN_CLEAVE = Object.freeze([143, 145, 4, 14, 16, 22, 24, 31, 35, 36, 37, 259, 265, 269, 270, 276, 282, 284, 286, 290, 391, 393, 393]);
export const ENEMIES_ARE_SLOW = Object.freeze([17, 19]);
export const ENEMIES_CANNOT_SLEEP = Object.freeze([15, 17, 18, 19, 22, 23, 32, 33, 35, 36, 37, 38, 257, 265, 266, 270, 284, 273, 274, 275, 284, 286, 289, 290]);
export const ENEMIES_CANNOT_DROWN = Object.freeze([11, 15, 17, 18, 19, 22, 23, 32, 33, 36, 37, 38, 41, 42, 257, 261, 265, 266, 270, 277, 281, 284, 287, 273, 274, 275, 279, 284, 286, 289, 290]);

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);

/** The shipped modsettings.json's keys the maneuvers read, the mod's own defaults; a hundredth-second slider is seconds here. */
export function readKiSettings(read) {
  return Object.freeze({
    skillCooldownBase: num(read('Skills.BaseCooldown'), 3), skillCooldownRange: num(read('Skills.CooldownVariance'), 1),
    skillSlowEnemies: true,
    maneuvers: bool(read('Maneuvers.Enabled'), true), maneuversThreshold: num(read('Maneuvers.MinimumDistance'), 5),
    movement: bool(read('MovementOverrides.Enabled'), true), movementFlyInside: bool(read('MovementOverrides.AllowInteriorFlying'), false),
    movementFlyHeight: num(read('MovementOverrides.FlyingHeight'), 2), movementRetreatSpeed: num(read('MovementOverrides.RetreatSpeed'), 1.0),
    movementRetreatDistanceMin: num(read('MovementOverrides.RetreatMinimumDistance'), 2), movementRetreatDistanceMax: num(read('MovementOverrides.RetreatMaximumDistance'), 8),
    chargeSpeedMult: num(read('Charge.Speed'), 4), chargeStartupDuration: num(read('Charge.StartupDuration'), 50) * 0.01,
    chargeDistanceMin: num(read('Charge.MinimumDistance'), 2), chargeDistanceMax: num(read('Charge.MaximumDistance'), 5), chargeRangeMax: num(read('Charge.MaximumRangeOffset'), 2),
    jumpSpeedMult: num(read('Jump.Speed'), 4), jumpStartupDuration: num(read('Jump.StartupDuration'), 25) * 0.01,
    jumpDistanceMin: num(read('Jump.MinimumDistance'), 1), jumpDistanceMax: num(read('Jump.MaximumDistance'), 3), jumpRangeMax: num(read('Jump.MaximumRangeOffset'), 2),
    dashSpeedMult: num(read('Dash.Speed'), 4), dashTargetDistance: num(read('Dash.TargetDistance'), 2),
    vfx: bool(read('Particles.Enable'), true), vfxChargeInterval: num(read('Particles.ChargeInterval'), 10) * 0.01,
  });
}

/** DynamicEnemies.DoesEnemyPreferRanged / CanEnemyJumpAttack / CanEnemyCleave / IsEnemySlow / CanEnemySleep / CanEnemyDrown. */
export function foeCaps(mobileId, settings) {
  return Object.freeze({
    prefersRanged: ENEMIES_PREFER_RANGED.includes(mobileId),
    canJumpAttack: ENEMIES_CAN_JUMP_ATTACK.includes(mobileId),
    canCleave: ENEMIES_CAN_CLEAVE.includes(mobileId),
    isSlow: settings.skillSlowEnemies && ENEMIES_ARE_SLOW.includes(mobileId),
    canSleep: !ENEMIES_CANNOT_SLEEP.includes(mobileId),
    canDrown: !ENEMIES_CANNOT_DROWN.includes(mobileId),
  });
}

/** (LiveSpeed + 150) x 0.025 - the mod's own walk base, not DFU's 95. */
export const foeSpeed = (liveSpeed) => (liveSpeed + SPEED_WALK_BASE) * SPEED_UNIT;

/** Flying, Aquatic and Spectral foes and a levitating one fly. */
export const flies = (behaviour, levitating) => behaviour === 'Flying' || behaviour === 'Aquatic' || behaviour === 'Spectral' || !!levitating;

/** PitchCheck(target, false): the angle, in degrees, between the flat line to the target and the true one. */
export function pitchDeg(selfPos, targetPos) {
  const dx = targetPos[0] - selfPos[0], dy = targetPos[1] - selfPos[1], dz = targetPos[2] - selfPos[2];
  const flat = Math.hypot(dx, dz);
  if (flat === 0 && dy === 0) return 0;
  return Math.abs(Math.atan2(dy, flat) * 180 / Math.PI);
}

/** get_CanRangedAttack: a ranged foe with magic and no magicka and no second ranged attack cannot. */
export const canRangedAttack = ({ prefersRanged, castsMagic, magicka, hasRangedAttack2 }) =>
  !!prefersRanged && !(castsMagic && magicka < 1 && !hasRangedAttack2);

/**
 * TakeAction's maneuver decision, before DFU's own TakeAction. `snap`: the foe's health/fatigue/attacking/oneShot/
 * behaviour/levitating/hostile, its melee timer, the clock and the skill timer, MeleeDistance, the target (in sight,
 * distance, health, isPlayer, y), the block's water level for an aquatic foe, and `rand` the 0..1 stream.
 * Answers the maneuver taken or null (then DFU's TakeAction runs and the movement override after it).
 */
export function decideManeuver(snap, caps, settings, rand) {
  if (snap.health < 1) return null;
  if (snap.fatigue < 1 && caps.canSleep) return null;
  if (snap.attacking) return null;
  const flying = flies(snap.behaviour, snap.levitating);
  const t = snap.target;
  const dist = t && t.inSight ? t.dist : Infinity;
  const pitch = t && t.inSight ? pitchDeg(snap.selfPos, t.pos) : 0;
  if (snap.oneShot || !t) return null;
  if (!(t.health > 0)) return null;
  if (t.isPlayer && !snap.hostile) return null;
  if (!t.inSight) return null;
  if (snap.meleeTimer !== 0) return null;
  if (!(snap.time - snap.lastSkillUse > snap.skillCooldown)) return null;
  if (snap.behaviour === 'Aquatic') {
    if (snap.blockWaterLevel === NO_WATER_LEVEL) return null;
    if (t.pos[1] >= -snap.blockWaterLevel * AQUATIC_WATER_UNIT) return null;
  }
  const reach = snap.meleeDistance;
  if (!caps.isSlow && (caps.prefersRanged || caps.canJumpAttack) && rand() > DASH_CHANCE && dist < reach * settings.dashTargetDistance) return 'dash';
  if (settings.maneuvers && !caps.isSlow && !caps.prefersRanged && dist > reach * settings.maneuversThreshold) {
    return pitch > PITCH_LEAP_DEG && !flying ? 'leap' : 'charge';
  }
  if (!caps.isSlow && !caps.prefersRanged) {
    if (!flying && (pitch > PITCH_LEAP_DEG || caps.canJumpAttack) && dist < reach * settings.jumpDistanceMax && dist > reach * settings.jumpDistanceMin) return 'leap';
    if ((flying || pitch <= PITCH_LEAP_DEG) && dist < reach * settings.chargeDistanceMax && dist > reach * settings.chargeDistanceMin) return 'charge';
  }
  return null;
}

/** ResetSkillTimer: the base plus the player's reflexes, plus or minus the variance, halved (floored, at least 1) on a miss. */
export function resetSkillTimer(time, settings, reflexes, rand, missed = false) {
  let cd = settings.skillCooldownBase + reflexes;
  cd += rangeInt(rand, -settings.skillCooldownRange, settings.skillCooldownRange);
  if (missed) { cd = Math.floor(cd * SKILL_MISS_HALVING); if (cd < 1) cd = 1; }
  return { lastSkillUse: time, skillCooldown: cd };
}
/** UnityEngine.Random.Range(int, int): the max is excluded. */
export const rangeInt = (rand, min, max) => (max <= min ? min : min + Math.floor(rand() * (max - min)));

/**
 * The movement override after DFU's TakeAction (settings.movement): a ranged foe keeps its retreat band; a flyer
 * (not an aquatic one) rises over a target below it. Answers the unscaled move (the host multiplies by foeSpeed x dt),
 * or null for none.
 */
export function movementOverride(snap, caps, settings) {
  if (!settings.movement || snap.oneShot) return null;
  const t = snap.target;
  if (!t || !(t.health > 0) || !t.inSight) return null;
  const reach = snap.meleeDistance;
  let move = [0, 0, 0];
  if (caps.prefersRanged && t.dist >= reach * settings.movementRetreatDistanceMin && canRangedAttack({ prefersRanged: caps.prefersRanged, castsMagic: snap.castsMagic, magicka: snap.magicka, hasRangedAttack2: snap.hasRangedAttack2 })
    && t.dist < reach * settings.movementRetreatDistanceMax) {
    const dx = snap.selfPos[0] - t.pos[0], dz = snap.selfPos[2] - t.pos[2];
    const n = Math.hypot(dx, dz) || 1;
    move = [move[0] + (dx / n) * RETREAT_PACE * settings.movementRetreatSpeed, 0, move[2] + (dz / n) * RETREAT_PACE * settings.movementRetreatSpeed];
  }
  const flying = flies(snap.behaviour, snap.levitating);
  if (flying && snap.behaviour !== 'Aquatic' && hoverAllowed(snap, settings)) {
    const heightDiff = Math.abs(t.pos[1] - snap.selfPos[1]);
    if (heightDiff < reach * settings.movementFlyHeight) {
      let rise = true;
      if (t.isPlayer) rise = !t.levitating;
      else if (t.mobile) {
        if ((t.mobile.behaviour === 'Flying' || snap.levitating) && !t.mobile.paralyzed) rise = false;
        else if (t.mobile.behaviour === 'Spectral') rise = false;
      }
      if (rise) move = [move[0], move[1] + 1, move[2]];
    }
  }
  return move[0] * move[0] + move[1] * move[1] + move[2] * move[2] > 0 ? move : null;
}
/** Inside, a flyer hovers only with AllowInteriorFlying and three seconds after spotting; outside always. */
function hoverAllowed(snap, settings) {
  if (!snap.inside) return true;
  return settings.movementFlyInside && snap.spotTime > FLY_INSIDE_SPOT_SECONDS;
}
