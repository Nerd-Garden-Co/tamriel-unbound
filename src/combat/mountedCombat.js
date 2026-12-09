// @ts-check
// MOUNTED COMBAT — a rider on a steed fights with melee, bow, and spells.
// Every weapon the rider can wield afoot they can wield mounted, and spells
// have the same movement freedom as a bow: you are never rooted to cast.
// Seven running speeds (the steed's own), each affecting damage and aim.
//
// SPEED TIERS (Mortal Online model, Daggerfall-steed speeds):
//   STOP (0)    — full aim, no bonus
//   WALK (1)    — full aim
//   TROT (2)    — slight crosshair sway
//   CANTER (3)  — moderate sway, +10% melee damage
//   GALLOP (4)  — heavy sway, +25% melee damage, bow drawn slower
//   CHARGE (5)  — severe sway, +50% melee, couched lance enabled
//   BOOST (6)   — max sway, +75% melee, drains mount stamina
//
// Mounted spellcasting: the casting bar fills while moving at any speed,
// same as a drawn bow. The crosshair sways with speed (same as archery).
// No rooting — if you can ride, you can cast.
//
// THE GAME'S PACES ONTO THE TIERS (steedSpeedTier): the motor has five ride facts - standing, the walk horse care
// walks (rideWalking), the sneak in the saddle (movingLessThanHalfSpeed: under half the ride base), DFU's plain ride
// (the 375 ride base) and the gallop (isRunning, where the upkeep tier's gate lets a mount run). STOP, WALK, TROT,
// CANTER and GALLOP are those five. CHARGE is a gallop held straight for CHARGE_HOLD_S with the forward key; BOOST is
// a charge on a swift steed - one whose pace scale (the horse's own Speed, STEED1, with the guild's mount perk) is
// BOOST_SCALE or more. A cart rides the same ladder; on foot there is no tier (null) and every foot law stands.
//
// THE COUCHED LANCE: Daggerfall has no lance; its one pole is the Staff, held in both hands. A later template named
// spear, lance or pike joins the set by its name (LANCE_NAME). Couched = a lance in both hands at CHARGE or BOOST.
//
// Held: `mounted-combat` is on HELD_FEATURES and nothing imports this file; it and its tests stay, import-free.

/** @typedef {0|1|2|3|4|5|6} SteedSpeed */

export const STEED_SPEED = Object.freeze({
  STOP: 0, WALK: 1, TROT: 2, CANTER: 3, GALLOP: 4, CHARGE: 5, BOOST: 6,
});

/** Speed tier effects. */
export const SPEED_EFFECTS = Object.freeze({
  [STEED_SPEED.STOP]:    Object.freeze({ meleeBonus: 0,   sway: 0,    bowSlow: 0,   castSlow: 0,   staminaDrain: 0 }),
  [STEED_SPEED.WALK]:    Object.freeze({ meleeBonus: 0,   sway: 0,    bowSlow: 0,   castSlow: 0,   staminaDrain: 0 }),
  [STEED_SPEED.TROT]:    Object.freeze({ meleeBonus: 0,   sway: 0.02, bowSlow: 0,   castSlow: 0,   staminaDrain: 1 }),
  [STEED_SPEED.CANTER]:  Object.freeze({ meleeBonus: 0.1, sway: 0.05, bowSlow: 0,   castSlow: 0,   staminaDrain: 2 }),
  [STEED_SPEED.GALLOP]:  Object.freeze({ meleeBonus: 0.25,sway: 0.12, bowSlow: 0.1, castSlow: 0.1, staminaDrain: 4 }),
  [STEED_SPEED.CHARGE]:  Object.freeze({ meleeBonus: 0.5, sway: 0.20, bowSlow: 0.2, castSlow: 0.2, staminaDrain: 8 }),
  [STEED_SPEED.BOOST]:   Object.freeze({ meleeBonus: 0.75,sway: 0.30, bowSlow: 0.3, castSlow: 0.3, staminaDrain: 16 }),
});

/** A gallop held straight this long, with the forward key, is a charge. */
export const CHARGE_HOLD_S = 1.5;
/** A charge at this pace scale or more (the steed's own Speed with the guild's perk, motor.js _rideScale) is a boost. */
export const BOOST_SCALE = 1.2;
/** The lance's couch adds this to the speed bonus at CHARGE and BOOST. */
export const LANCE_COUCH_BONUS = 0.5;
/** The sway's wander rate, cycles a second, and the pitch's share of it. */
export const SWAY_HZ = 1.1;
export const SWAY_PITCH_SHARE = 0.6;
/** The mount's stamina pool, and the tier an exhausted mount falls to. */
export const MOUNT_STAMINA = 200;
/** The `mounted.*` tunable each scalar answers to (the Rust twin declares the same names in tuo_tunables). */
export const MOUNTED_TUNABLES = Object.freeze({
  chargeHoldS: 'mounted.charge_hold_s', boostScale: 'mounted.boost_scale', lanceCouchBonus: 'mounted.lance_couch_bonus',
  swayHz: 'mounted.sway_hz', swayPitchShare: 'mounted.sway_pitch_share', mountStamina: 'mounted.mount_stamina',
  castArcDeg: 'mounted.cast_arc_deg', torsoShare: 'mounted.torso_share',
});

/** The lance set: Daggerfall's Staff (template 115, its one pole), and any template whose name says it is one. */
export const LANCE_TEMPLATES = Object.freeze([115]);
export const LANCE_NAME = /\b(spear|lance|pike)\b/i;
/** @param {{templateIndex?: number, name?: string, shortName?: string}|null|undefined} item */
export const isLance = (item) => !!item && (LANCE_TEMPLATES.includes(item.templateIndex ?? -1) || LANCE_NAME.test(item.name ?? item.shortName ?? ''));
/** The lance couched: in both hands, at CHARGE or more. */
export const couchedLance = (item, twoHanded, speed) => isLance(item) && !!twoHanded && speed >= STEED_SPEED.CHARGE;

/**
 * THE STEED'S TIER off the motor's ride facts (null on foot: no tier, the foot law).
 * @param {{ riding?: boolean, standing?: boolean, walking?: boolean, slow?: boolean, running?: boolean, chargeS?: number, paceScale?: number }} f
 * @returns {SteedSpeed|null}
 */
export function steedSpeedTier({ riding = false, standing = false, walking = false, slow = false, running = false, chargeS = 0, paceScale = 1 } = {}) {
  if (!riding) return null;
  if (standing) return STEED_SPEED.STOP;
  if (walking) return STEED_SPEED.WALK;
  if (!running) return slow ? STEED_SPEED.TROT : STEED_SPEED.CANTER;
  if (!(chargeS >= CHARGE_HOLD_S)) return STEED_SPEED.GALLOP;
  return Number.isFinite(paceScale) && paceScale >= BOOST_SCALE ? STEED_SPEED.BOOST : STEED_SPEED.CHARGE;
}

/**
 * Mounted damage modifier: base melee damage × (1 + speedBonus).
 * At full gallop: 1.75× damage. Couched lance at charge: 2.5× (lance bonus + charge).
 * A miss (0) stays a miss; on foot (null) the blow is its own.
 * @param {number} baseDamage
 * @param {SteedSpeed|null} speed
 * @param {boolean} [couched] lance couched, applies an extra 0.5× at CHARGE+
 */
export const mountedMeleeDamage = (baseDamage, speed, couched = false) => {
  if (speed == null || !(baseDamage > 0)) return baseDamage;
  const bonus = SPEED_EFFECTS[speed]?.meleeBonus ?? 0;
  const lance = couched && speed >= STEED_SPEED.CHARGE ? LANCE_COUCH_BONUS : 0;
  return Math.ceil(baseDamage * (1 + bonus + lance) - 1e-9);   // the epsilon: 100 x 1.1 is 110.00000000000001 in a double, and a ceil of it is 111
};

/**
 * Aim sway in radians — the crosshair wanders by this much at the given speed.
 * Zero at STOP/WALK; builds to 0.3 rad at BOOST.
 * @param {SteedSpeed|null} speed
 * @returns {number}
 */
export const mountedSway = (speed) => (speed == null ? 0 : SPEED_EFFECTS[speed]?.sway ?? 0);

/** A small stable stream off a seed (the sway's phases; never the game's rolls). */
const lcg = (seed) => { let s = (seed | 0) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/**
 * THE SWAY AS A TURN: the crosshair's wander at time `t`, a yaw and a pitch offset in radians, each within the tier's
 * sway - two slow sines whose phases the seed sets, so a ride's sway is its own and a pin's is repeatable.
 * @param {SteedSpeed|null} speed
 * @param {number} t seconds
 * @param {number} seed
 * @returns {{ yaw: number, pitch: number }}
 */
export function mountedSwayOffset(speed, t, seed = 0) {
  const a = mountedSway(speed);
  if (!(a > 0) || !Number.isFinite(t)) return { yaw: 0, pitch: 0 };
  const r = lcg(seed);
  const p1 = r() * 2 * Math.PI, p2 = r() * 2 * Math.PI;
  const w = 2 * Math.PI * SWAY_HZ * t;
  return { yaw: a * Math.sin(w + p1), pitch: a * SWAY_PITCH_SHARE * Math.sin(0.73 * w + p2) };
}

/** A unit direction from a yaw and a pitch (the camera's own: fwd = (sin yaw cos pitch, sin pitch, cos yaw cos pitch)). */
export const aimDir = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];

/** The look swayed: the direction a shot or a spell leaves along at this tier, time and seed. */
export function mountedAimDir(yaw, pitch, speed, t, seed = 0) {
  const o = mountedSwayOffset(speed, t, seed);
  return aimDir(yaw + o.yaw, pitch + o.pitch);
}

/**
 * Casting time multiplier — how much LONGER a spell takes at this speed.
 * At BOOST: 1.3× cast time. Same as bow draw time.
 * @param {SteedSpeed|null} speed
 * @returns {number}
 */
export const mountedCastSlow = (speed) => 1 + (speed == null ? 0 : SPEED_EFFECTS[speed]?.castSlow ?? 0);

/** Bow draw multiplier — how much LONGER the draw takes at this speed. */
export const mountedBowSlow = (speed) => 1 + (speed == null ? 0 : SPEED_EFFECTS[speed]?.bowSlow ?? 0);

/**
 * Mount stamina drain per second at this speed while in combat stance.
 * @param {SteedSpeed|null} speed
 * @returns {number}
 */
export const mountedStaminaDrain = (speed) => (speed == null ? 0 : SPEED_EFFECTS[speed]?.staminaDrain ?? 0);

/**
 * A rider's mounted combat state.
 * @typedef {{
 *   mounted: boolean,
 *   speed: SteedSpeed,
 *   weapon: 'melee' | 'bow' | 'spell' | null,
 *   couched: boolean,
 *   casting: boolean,
 *   castProgress: number,
 *   chargeS: number,
 *   mountStamina: number,
 *   mountMaxStamina: number,
 * }} MountedRider
 */

/** @returns {MountedRider} */
export const createMountedRider = () => ({
  mounted: false, speed: STEED_SPEED.STOP, weapon: null, couched: false,
  casting: false, castProgress: 0, chargeS: 0, mountStamina: MOUNT_STAMINA, mountMaxStamina: MOUNT_STAMINA,
});

/**
 * Tick the rider: drain mount stamina, progress cast.
 * @param {MountedRider} r
 * @param {number} dt — seconds
 */
export const mountedTick = (r, dt) => {
  if (!r.mounted) return;
  if (r.weapon) {
    r.mountStamina = Math.max(0, r.mountStamina - mountedStaminaDrain(r.speed) * dt);
  }
  if (r.casting) {
    r.castProgress = Math.min(1, r.castProgress + dt / mountedCastSlow(r.speed));
  }
  if (r.mountStamina <= 0 && r.speed > STEED_SPEED.TROT) {
    // exhausted mount drops to trot
    r.speed = STEED_SPEED.TROT;
  }
};

/**
 * THE RIDE'S FRAME: the motor's facts into the rider - the charge held, the tier, the weapon in hand and the lance -
 * then the tick. `forward` the forward key (a charge is a gallop held with it); `weapon` what the hands carry;
 * `lance` whether both hands hold a lance (couchedLance's two). Off the mount the rider rests and the charge is let go.
 * @param {MountedRider} r
 * @param {number} dt
 * @param {{ riding?: boolean, standing?: boolean, walking?: boolean, slow?: boolean, running?: boolean, forward?: boolean, paceScale?: number, weapon?: MountedRider['weapon'], lance?: boolean, casting?: boolean }} f
 * @returns {SteedSpeed|null} the tier this frame (null on foot)
 */
export function mountedRide(r, dt, { riding = false, standing = false, walking = false, slow = false, running = false, forward = false, paceScale = 1, weapon = null, lance = false, casting = false } = {}) {
  const d = Number.isFinite(dt) && dt > 0 ? dt : 0;
  r.mounted = !!riding;
  if (!riding) { r.speed = STEED_SPEED.STOP; r.chargeS = 0; r.couched = false; r.weapon = weapon; r.casting = !!casting; return null; }
  r.chargeS = running && forward && !standing && !walking ? r.chargeS + d : 0;
  const tier = /** @type {SteedSpeed} */ (steedSpeedTier({ riding, standing, walking, slow, running, chargeS: r.chargeS, paceScale }));
  r.speed = tier;
  r.weapon = weapon;
  r.casting = !!casting;
  if (!casting) r.castProgress = 0;
  r.couched = !!lance && weapon === 'melee' && tier >= STEED_SPEED.CHARGE;
  mountedTick(r, d);
  if (r.speed !== tier) r.chargeS = 0;   // an exhausted mount's trot ends the charge
  return r.speed;
}

/** The rider's own breath: fatigue UNITS a second at this tier while a weapon is in hand (the host's fatigue door takes
 *  them, SWING_FATIGUE_COST's scale) - the table's number, small by design: it is the MOUNT that tires (mountedTick). */
export const mountedRiderFatigue = (speed, dt) => (speed == null || !(dt > 0) ? 0 : mountedStaminaDrain(speed) * dt);
