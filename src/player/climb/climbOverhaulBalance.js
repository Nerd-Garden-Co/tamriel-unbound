// Climbing Overhaul 1.0.0-rc1 (demifiend000), ClimbingBalance off the IL (vendor/climbing-overhaul/il/) - the anchor
// tables read out of the assembly's data, the curves between them, the chance the mod answers FormulaHelper with.
// Unity's Mathf is float: every step here rounds to float32 as the C# did, so the Rust twin replays it bit for bit.
const F = Math.fround;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => F(F(a) + F(F(F(b) - F(a)) * clamp01(t)));
const inverseLerp = (a, b, v) => (a !== b ? clamp01(F(F(F(v) - F(a)) / F(F(b) - F(a)))) : 0);
/** Mathf.RoundToInt: Math.Round's half-to-even. */
export function roundToInt(v) {
  const fl = Math.floor(v);
  const d = v - fl;
  if (d > 0.5) return fl + 1;
  if (d < 0.5) return fl;
  return fl % 2 === 0 ? fl : fl + 1;
}

export const MIN_SKILL = 1;
export const MAX_SKILL = 100;
export const FIRST_BALANCE_ANCHOR_SKILL = 10;
export const BASE_CHANCE = Object.freeze({ initialClimb: 70, airborneGrasp: 40, continueClimb: 50, regainHold: 20 });
export const KHAJIIT_EFFECTIVE_SKILL_BONUS = 15;
export const ENHANCED_CLIMBING_EFFECTIVE_SKILL_BONUS = 20;
export const MAXIMUM_LUCK_SUCCESS_BONUS = 10;
export const MAXIMUM_CONTINUE_CLIMB_SUCCESS_CHANCE = 99;
export const MAXIMUM_REGAIN_HOLD_SUCCESS_CHANCE = 99;
export const CLEAN_RANGE_MULTIPLIER = 2;
export const SLIP_CHANCE_MULTIPLIER = F(1.25);
export const REGAIN_HOLD_CHANCE_MULTIPLIER = 1;
export const WALL_JUMP_REGRAB_CHANCE_MULTIPLIER = F(1.25);
export const WALL_JUMP_HEIGHT_MULTIPLIER = F(1.35);
export const WALL_JUMP_GRIP_COST_MULTIPLIER = F(1.1);
export const GRIP_EXHAUSTION_FATIGUE_PENALTY_FRACTION = F(0.05);
export const WALL_JUMP_VERTICAL_IMPULSE_MULTIPLIER = F(Math.sqrt(F(1.35)));
export const INITIAL_CLIMB_DELAY_MULTIPLIER = F(0.6);
export const STATIONARY_DRAIN_FRACTION = F(0.25);
export const MOVEMENT_DISTANCE_EPSILON = F(0.001);
export const MAXIMUM_TRACKED_DISTANCE_PER_FIXED_UPDATE = 1;
export const ENDURANCE_SKILLS = Object.freeze([10, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100]);
export const CLEAN_RANGE_WORLD_UNITS = Object.freeze([2.1335999965667725, 2.7432000637054443, 3.0480000972747803, 3.352800130844116, 3.962399959564209, 4.572000026702881, 5.486400127410889, 6.4008002281188965, 7.010400295257568, 7.619999885559082, 8.229599952697754]);
export const PROBABILITY_SKILLS = Object.freeze([10, 20, 30, 40, 50, 60, 70, 75, 80, 90, 100]);
export const SLIP_CHANCE_PERCENT = Object.freeze([30, 25, 20, 15, 11, 8, 5, 4, 3, 2, 1]);
export const REGAIN_HOLD_CHANCE_PERCENT = Object.freeze([35, 45, 55, 65, 75, 84, 91, 94, 96, 98, 99]);
export const FATIGUE_PERCENT_ANCHORS = Object.freeze([0, F(0.1), F(0.25), F(0.5), F(0.75), 1]);
export const FRESH_ATTEMPT_GRIP_ANCHORS = Object.freeze([0, F(0.25), F(0.5), F(0.75), F(0.9), 1]);

/** InterpolateAnchors: clamped at both ends, linear between the two anchors around x; 0 for a broken table. */
export function interpolateAnchors(x, xs, ys) {
  if (!xs || !ys || xs.length === 0 || xs.length !== ys.length) return 0;
  if (!(x > xs[0])) return ys[0];
  const last = xs.length - 1;
  if (!(x < xs[last])) return ys[last];
  for (let i = 1; i < xs.length; i++) {
    if (!(x > xs[i])) return lerp(ys[i - 1], ys[i], inverseLerp(xs[i - 1], xs[i], x));
  }
  return ys[last];
}

/** GetLiveClimbingSkill: the live skill clamped 1..100; no entity reads 1. */
export const liveClimbingSkill = (skill) => (skill == null ? 1 : clamp(Math.trunc(skill), MIN_SKILL, MAX_SKILL));

/** GetModifiedProbabilitySkill: +15 for a Khajiit, +20 under the Climbing effect, clamped 1..100. */
export function modifiedProbabilitySkill(i) {
  let s = liveClimbingSkill(i?.climbing);
  if (i?.khajiit) s += KHAJIIT_EFFECTIVE_SKILL_BONUS;
  if (i?.enhanced) s += ENHANCED_CLIMBING_EFFECTIVE_SKILL_BONUS;
  return clamp(s, MIN_SKILL, MAX_SKILL);
}

/** ApplyLuckSuccessBonus: Lerp(0, 10, luck / 100) added and truncated, clamped 0..100; no entity clamps alone. */
export function applyLuckSuccessBonus(chance, luck) {
  if (luck == null) return clamp(chance, 0, 100);
  const bonus = lerp(0, MAXIMUM_LUCK_SUCCESS_BONUS, F(F(Math.trunc(luck)) * F(0.01)));
  return clamp(Math.trunc(F(F(chance) + bonus)), 0, 100);
}

/** GetFreshAttemptGrip: the fatigue fraction through the two fatigue anchors; no entity or no fatigue reads 0. */
export function freshAttemptGrip(currentFatigue, maxFatigue) {
  if (currentFatigue == null || maxFatigue == null || !(maxFatigue > 0)) return 0;
  return interpolateAnchors(clamp01(F(F(currentFatigue) / F(maxFatigue))), FATIGUE_PERCENT_ANCHORS, FRESH_ATTEMPT_GRIP_ANCHORS);
}

/** GetGripExhaustionFatiguePenalty: a twentieth of the maximum, at least one. */
export const gripExhaustionFatiguePenalty = (maxFatigue) => (maxFatigue > 0 ? Math.max(1, roundToInt(F(F(maxFatigue) * GRIP_EXHAUSTION_FATIGUE_PENALTY_FRACTION))) : 0);

/** GetCleanRangeWorldUnits: the endurance curve at the skill (at least 10), doubled. */
export const cleanRangeWorldUnits = (skill) => F(interpolateAnchors(Math.max(skill, FIRST_BALANCE_ANCHOR_SKILL), ENDURANCE_SKILLS, CLEAN_RANGE_WORLD_UNITS) * CLEAN_RANGE_MULTIPLIER);

/** GetContinueClimbSuccessChance: 100 less the slip curve times 1.25, rounded and clamped. */
export const continueClimbSuccessChance = (skill) => clamp(roundToInt(F(100 - F(interpolateAnchors(Math.max(skill, FIRST_BALANCE_ANCHOR_SKILL), PROBABILITY_SKILLS, SLIP_CHANCE_PERCENT) * SLIP_CHANCE_MULTIPLIER))), 0, 100);

/** GetRegainHoldSuccessChance: the regain curve, rounded and clamped. */
export const regainHoldSuccessChance = (skill) => clamp(roundToInt(F(interpolateAnchors(Math.max(skill, FIRST_BALANCE_ANCHOR_SKILL), PROBABILITY_SKILLS, REGAIN_HOLD_CHANCE_PERCENT) * REGAIN_HOLD_CHANCE_MULTIPLIER)), 0, 100);

/** GetClimbingSpeedMultiplier: 0.75 + 0.005 x the skill clamped 1..100. */
export const climbingSpeedMultiplier = (skill) => F(F(0.75) + F(F(0.005) * F(clamp(skill, MIN_SKILL, MAX_SKILL))));

/** GetInitialClimbTimerBonus: the extra the start timer gains a frame, dt x (1 / 0.6 - 1). */
export function initialClimbTimerBonus(dt) {
  const m = INITIAL_CLIMB_DELAY_MULTIPLIER;
  if (!(m > 0) || !(m < 1)) return 0;
  return F(F(dt) * F(F(F(1) / m) - F(1)));
}

/** CalculateVanilla111ClimbingChance: FormulaHelper's own (DFU 1.1.1), in float; no entity answers the base. */
export function vanilla111Chance(base, i) {
  if (!i) return base;
  let skill = Math.trunc(i.climbing ?? 0);
  const luck = Math.trunc(i.luck ?? 0);
  if (i.khajiit) skill += 30;
  if (i.enhanced) skill *= 2;
  skill = clamp(skill, 5, 95);
  const luckBonus = lerp(0, 10, F(F(luck) * F(0.01)));
  return Math.trunc(F(lerp(base, 100, F(F(skill) * F(0.01))) + luckBonus));
}

/** CalculateWallJumpRegrabChance: the vanilla chance times 1.25 - DFU's AdvancedClimbing wall eject, never run here. */
export const wallJumpRegrabChance = (base, i) => clamp(roundToInt(F(F(vanilla111Chance(base, i)) * WALL_JUMP_REGRAB_CHANCE_MULTIPLIER)), 0, 100);

/** CalculateChance: the continue (50) and regain (20) checks on the curves, the start and grasp DFU's own. */
export function calculateChance(base, i, slipChanceMultiplier = 1) {
  const skill = modifiedProbabilitySkill(i);
  const luck = i ? i.luck : null;
  if (base === BASE_CHANCE.continueClimb) {
    const success = Math.min(MAXIMUM_CONTINUE_CLIMB_SUCCESS_CHANCE, applyLuckSuccessBonus(continueClimbSuccessChance(skill), luck));
    const risk = F(F(100 - success) * clamp(F(slipChanceMultiplier), F(0.5), 2));
    return clamp(roundToInt(F(100 - risk)), 1, 99);
  }
  if (base === BASE_CHANCE.regainHold) return Math.min(MAXIMUM_REGAIN_HOLD_SUCCESS_CHANCE, applyLuckSuccessBonus(regainHoldSuccessChance(skill), luck));
  return vanilla111Chance(base, i);
}

/** CalculateClimbingChanceOverride: the regrab roll on a pending wall jump, else the curves. */
export function climbingChanceOverride(base, i, { slipChanceMultiplier = 1, enhancedWallJump = true, wallJumpRegrabPending = false } = {}) {
  if (enhancedWallJump && base === BASE_CHANCE.airborneGrasp && wallJumpRegrabPending) return wallJumpRegrabChance(base, i);
  return calculateChance(base, i, slipChanceMultiplier);
}
