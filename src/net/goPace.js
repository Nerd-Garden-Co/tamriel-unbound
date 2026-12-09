// @ts-check
// GO-PACE: the Go server's speed law (backend-go internal/world/movelaw.go) as the client reads it. The server moves a
// player at the pace its signed sheet gives the gait an input names, times the input's forward; so the forward a
// GoSession sends is its measured speed over that same pace, and the server's echo lands where the player walked. A
// player who outruns the sheet is held to it by the server, never here.
import { walkSpeed, runSpeed, rideSpeed, crouchSpeed, sneakSpeed, swimSpeed, LEVITATE_MOVE_SPEED } from '../player/motor.js';
import { climbingSpeed } from '../player/climbing.js';
import { effectiveSkill } from '../systems/skillSoftcap.js';
import { DF_RIDE_BASE, DF_CART_BASE } from '../systems/transport.js';
import { steedSpeedScale } from '../systems/steedCare.js';
import { WAGON_SOUND_BOON } from '../systems/upkeep/upkeepTiers.js';
import { guildPerkBonus, GUILD_LEVEL_MAX } from '../systems/mods/guild-level/index.js';
import { speedOverMax } from './firmament/firmamentLaw.js';
import { permanentSkillValue, SKILLS } from '../systems/skills.js';
import { hasHorse, hasCart } from '../systems/inventorySession.js';

/** ClientInput.gait (tuo_gameplay_v1.proto enum Gait). */
export const GAIT = Object.freeze({ FOOT: 0, CROUCH: 1, SNEAK: 2, SWIM: 3, HORSE: 4, CART: 5, CLIMB: 6, LEVITATE: 7 });
/** The sheet's transport bits (persist.MountHorse / MountCart). */
export const MOUNT_HORSE = 1;
export const MOUNT_CART = 2;
/** What the server reads of a sheet that does not carry a skill. */
export const SKILL_ASSUMED = 30;
/** The best pace a legal ride reaches - the server cannot see the steed, the wagon or the guild. */
export const STEED_PACE_MAX = steedSpeedScale(Infinity, { paceFloor: false });
export const WAGON_PACE_MAX = WAGON_SOUND_BOON;
export const GUILD_MOUNT_MAX = guildPerkBonus(GUILD_LEVEL_MAX).economy.mount ?? 0;
const DFU_DEFAULT_SPEED = 50;
const DFU_STAT_MAX = 100;

const skillOr = (v) => (Number.isFinite(v) && v > 0 ? effectiveSkill(Math.trunc(v)) : SKILL_ASSUMED);

/**
 * The server's paces for a sheet - the permanent Speed and the raw Running / Swimming / Climbing the realm checkpoint
 * projects, and the mount bits the pack carries.
 * @param {{ speed?: number, running?: number, swimming?: number, climbing?: number, mount?: number }} [sheet]
 */
export function goPaces(sheet = {}) {
  const s = Number.isFinite(sheet.speed) && /** @type {number} */ (sheet.speed) > 0 ? Math.trunc(/** @type {number} */ (sheet.speed)) : DFU_DEFAULT_SPEED;
  const sp = Math.min(s, DFU_STAT_MAX + speedOverMax());
  const run = skillOr(sheet.running), swim = skillOr(sheet.swimming), climb = skillOr(sheet.climbing);
  const walk = walkSpeed(sp), running = runSpeed(sp, run);
  const ride = 1 + GUILD_MOUNT_MAX;
  return Object.freeze({
    walk, run: running,
    crouch: crouchSpeed(sp), crouchRun: runSpeed(sp, run, true),
    sneak: sneakSpeed(walk),
    swim: swimSpeed(walk, swim), swimRun: swimSpeed(running, swim),
    horse: rideSpeed(sp, DF_RIDE_BASE) * STEED_PACE_MAX * ride,
    gallop: runSpeed(sp, run, false, DF_RIDE_BASE) * STEED_PACE_MAX * ride,
    cart: rideSpeed(sp, DF_CART_BASE) * WAGON_PACE_MAX * ride,
    climb: climbingSpeed(walk, true, climb),
    levitate: LEVITATE_MOVE_SPEED,
    mount: Number.isInteger(sheet.mount) ? /** @type {number} */ (sheet.mount) : 0,
  });
}

/**
 * The pace an input in `gait` integrates at (movelaw.go MoveSpeeds.Pace): running cancels a sneak, no wagon runs, and a
 * ride the sheet's pack lacks - or a gait no client names - is on foot.
 * @param {ReturnType<typeof goPaces>} p @param {number} gait @param {boolean} sprint
 */
export function goPace(p, gait, sprint) {
  const pick = (walk, run) => (sprint ? run : walk);
  switch (gait) {
    case GAIT.CROUCH: return pick(p.crouch, p.crouchRun);
    case GAIT.SNEAK: return pick(p.sneak, p.run);
    case GAIT.SWIM: return pick(p.swim, p.swimRun);
    case GAIT.HORSE: if (p.mount & MOUNT_HORSE) return pick(p.horse, p.gallop); break;
    case GAIT.CART: if (p.mount & MOUNT_CART) return p.cart; break;
    case GAIT.CLIMB: return p.climb;
    case GAIT.LEVITATE: return p.levitate;
    default: break;
  }
  return pick(p.walk, p.run);
}

/** The gait a pose names: its mount word (wire.js rideOf `rd`), else on foot - every other mode moves slower than the
 *  foot's pace, so the foot's pace carries it at the right share. @param {{ rd?: number }|null|undefined} pose */
export const gaitOfPose = (pose) => (pose?.rd === 2 ? GAIT.CART : pose?.rd === 1 ? GAIT.HORSE : GAIT.FOOT);

/** What the server's sheet holds of an entity - the base Speed (never the live, buffed one), the raw Running / Swimming
 *  / Climbing the realm checkpoint saves, and the transport the pack carries - for GoSession.setGoSheet. */
export const goSheetOf = (e) => ({
  speed: e?.stats?.speed,
  running: permanentSkillValue(e ?? {}, SKILLS.Running),
  swimming: permanentSkillValue(e ?? {}, SKILLS.Swimming),
  climbing: permanentSkillValue(e ?? {}, SKILLS.Climbing),
  mount: (hasHorse(e?.items ?? []) ? MOUNT_HORSE : 0) | (hasCart(e?.items ?? []) ? MOUNT_CART : 0),
});
