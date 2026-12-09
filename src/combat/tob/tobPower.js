// @ts-check
// M2-3: Tome of Battle's POWER ATTACKS - the charge a held swing or a drawn bow gathers (UpdatePower
// rva=60b4), the floor and ceiling by the striker's stats (get_powerMin rva=36fc, get_powerMax rva=3668), the gain rate
// (get_powerSpeed rva=37b4), the cost (get_powerCost rva=3992), a bow's draw limit (get_powerMaxDrawTime rva=38e8), the
// power taken at the blow (SetPower rva=5f94) and what it does to the attack (AdjustWeaponHitChanceMod rva=a99c,
// AdjustWeaponAttackDamage rva=ab30, CalculateWeaponAttackDamage rva=aca8 and the hand-to-hand twin rva=b29c).
import { T } from './tobTunables.js';
import { roundHalfEven as rnd } from '../weapon/weaponWidgetMotion.js';   // Mathf.RoundToInt rounds half to even
import { WT_BOW } from './tobReach.js';

export const DAMAGE_VANILLA = 0, DAMAGE_SCALED = 1, DAMAGE_DETERMINISTIC = 2;
export const ACCURACY_NONE = 0, ACCURACY_BOWS = 1, ACCURACY_ALL = 2;
const ceil = Math.ceil;
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const lerpUnclamped = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** The striker's sheet as the power laws read it. */
export const sheet = (o = {}) => ({ strength: 50, agility: 50, intelligence: 50, willpower: 50, criticalStrike: 0, archery: 0, weaponSkill: 0, weaponSkillId: 30, weaponWeightKg: 0, magicSkillAverage: 0, readySpell: false, grounded: true, ...o });

/** powerMax: a spell's 100 x INT/50 + magic skill average/200 x mod; a blow's 100 x STR/50 + Critical Strike/200 x mod; whole, up. */
export function powerMax(s, tun = null) {
  const m = T(tun, 'tob.powerAttacks.powerCeilingModifier');
  return s.readySpell ? ceil(100 * (s.intelligence / 50) + (s.magicSkillAverage / 200) * m) : ceil(100 * (s.strength / 50) + (s.criticalStrike / 200) * m);
}
/** powerMin: -100 + 100 x INT/50 + 50 x WIL/50 x mod for a spell; -100 + 100 x STR/50 + 50 x AGI/50 x mod for a blow. */
export function powerMin(s, tun = null) {
  const m = T(tun, 'tob.powerAttacks.powerFloorModifier');
  return s.readySpell ? ceil(-100 + 100 * (s.intelligence / 50) + 50 * (s.willpower / 50) * m) : ceil(-100 + 100 * (s.strength / 50) + 50 * (s.agility / 50) * m);
}
/** powerSpeed (per second of charge): a spell's magic skill average x WIL/50; a bow's weapon skill x STR/50; a melee weapon's
 *  skill x (2 - weight/15 clamped 0..1.9); the fists' Hand-to-Hand; halved in the air; x mod; whole, up. */
export function powerSpeed(s, weaponType, tun = null) {
  const m = T(tun, 'tob.powerAttacks.gainSpeedModifier');
  if (s.readySpell) return ceil(s.magicSkillAverage * (s.willpower / 50) * m);
  const air = s.grounded ? 1.0 : 0.5;
  if (s.weaponWeightKg > 0 || s.weaponSkillId !== 30) {
    if (weaponType === WT_BOW) return ceil(s.weaponSkill * (s.strength / 50) * air * m);
    return ceil(s.weaponSkill * clamp(2 - s.weaponWeightKg / 15, 0, 1.9) * air * m);
  }
  return ceil(s.weaponSkill * air * m);
}
/** powerCost (the charge a blow spends, per second of a held draw): a spell's 100; else 100 - AGI/2 x mod; whole, up. */
export const powerCost = (s, tun = null) => (s.readySpell ? 100 : ceil(100 - (s.agility / 2) * T(tun, 'tob.powerAttacks.swingCostModifier')));
/** powerMaxDrawTime: an override's draw time (rounded, x mod), else 100/powerSpeed + STR/200 + Archery/200 x mod. */
export function powerMaxDrawTime(s, weaponType, override = null, tun = null) {
  const m = T(tun, 'tob.powerAttacks.maxDrawTimeModifier');
  if (override && override.drawTime != null) return rnd(override.drawTime * m);
  return 100 / powerSpeed(s, weaponType, tun) + s.strength / 200 + (s.archery / 200) * m;
}

/** The charge's state. */
export const startPower = () => ({ current: 0, lastPower: 0, drawTimer: 0, jumped: false, lastHand: true });

/**
 * UpdatePower, one frame: sheathed / equipping / the hand changed clears the charge; a jump halves it; running drains
 * it at the cost rate (a bow on its drawn frame likewise); a readied spell charges at the speed; a bow's drawn frame
 * charges at the speed until the draw's limit; a loosed bow's reload sways 0..100 on a sine; a weapon at rest charges
 * at the speed; never under 0 or over 100.
 * @param {ReturnType<typeof startPower>} p
 */
export function updatePower(p, f, s, tun = null) {
  if (f.paused) return p;
  const { weaponType } = f;
  if (f.sheathed || f.equipCountdown > 0 || f.usingRightHand !== p.lastHand || (weaponType === WT_BOW && !f.reloaded && !s.readySpell && f.spellCast)) {
    p.current = 0; p.lastHand = f.usingRightHand; p.drawTimer = 0; return p;
  }
  if (f.jumping) { if (!p.jumped) { p.jumped = true; if (p.current > 0) p.current -= p.current * 0.5; } } else p.jumped = false;
  const speed = powerSpeed(s, weaponType, tun), cost = powerCost(s, tun), maxDraw = powerMaxDrawTime(s, weaponType, f.override, tun);
  const drain = () => { p.current = p.current > 0 ? p.current - f.dt * cost : 0; };
  if (f.running && !f.standingStill) {
    if (weaponType === WT_BOW) {
      if (f.bowDrawback) { if (f.state === 6 || f.frame === 3) drain(); }
      else if (f.reloaded) { p.drawTimer = 0; drain(); }
    } else drain();
  } else if (s.readySpell) {
    p.current = p.current < 100 ? p.current + f.dt * speed : 100;
  } else if (weaponType === WT_BOW) {
    if (f.bowDrawback) {
      if (f.state === 6 || f.frame === 3) {
        if (p.current < 100 && p.drawTimer < maxDraw) p.current += f.dt * speed;
        else if (p.drawTimer < maxDraw) p.current = 100;
        else if (p.current > 0) p.current -= f.dt * speed;
      }
    } else if (f.reloaded) {
      p.drawTimer += f.dt;
      p.current = lerp(0, 100, 0.5 + Math.sin((maxDraw / 8.5) * p.drawTimer * (speed / 100)) * 0.75);
    }
  } else if (!f.attacking && !f.offHandAttacking) {
    p.current = p.current < 100 ? p.current + f.dt * speed : 100;
  }
  if (p.current < 0) p.current = 0;
  return p;
}

/** SetPower at the blow: the power taken = lerp(min, max, current/100) / 100, then the cost spent. */
export function setPower(p, s, tun = null) {
  p.lastPower = lerp(powerMin(s, tun), powerMax(s, tun), p.current / 100) / 100;
  p.current -= powerCost(s, tun);
  return p.lastPower;
}

/** AdjustWeaponHitChanceMod for the player's blow: the chance x the last power under AccuracyScaling (bows only, or all), whole up. */
export function powerToHit(chance, lastPower, weaponType, tun = null) {
  if (!(T(tun, 'tob.powerAttacks.enable') > 0)) return chance;
  const mode = T(tun, 'tob.powerAttacks.accuracyScaling');
  if (mode === ACCURACY_ALL || (mode === ACCURACY_BOWS && weaponType === WT_BOW)) return ceil(chance * lastPower);
  return chance;
}
/** AdjustWeaponAttackDamage: under Random Range with Scaling the rolled damage x the last power, whole up; never below 0. */
export function powerDamage(damage, lastPower, tun = null) {
  if (!(T(tun, 'tob.powerAttacks.enable') > 0)) return damage;
  let d = damage;
  if (T(tun, 'tob.powerAttacks.damage') === DAMAGE_SCALED) d = ceil(d * lastPower);
  return d < 0 ? 0 : d;
}
/** CalculateWeaponAttackDamage's base under Deterministic: the weapon's span at the last power (unclamped), floored - in
 *  place of the roll; the roll itself otherwise (`rolled` is DFU's Random.Range(min, max + 1)). */
export function powerBaseDamage(rolled, min, max, lastPower, tun = null) {
  if (T(tun, 'tob.powerAttacks.enable') > 0 && T(tun, 'tob.powerAttacks.damage') === DAMAGE_DETERMINISTIC) return Math.floor(lerpUnclamped(min, max, lastPower));
  return rolled;
}
/** The hand-to-hand twin: under Power Attacks (any mode) the fists' span at the last power. */
export function powerHandToHandDamage(rolled, min, max, lastPower, tun = null) {
  if (T(tun, 'tob.powerAttacks.enable') > 0) return Math.floor(lerpUnclamped(min, max, lastPower));
  return rolled;
}
