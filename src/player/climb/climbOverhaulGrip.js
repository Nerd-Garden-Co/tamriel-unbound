// Climbing Overhaul 1.0.0-rc1 (demifiend000), ClimbingOverhaulRuntime's grip episode off the IL: a fresh grip at the
// first climbing step, drained by the wall travelled over the clean range, spent to an exhausted free fall. The
// motor hands it the classic machine's step (player/motor.js _climbStep); the stops it asks for are the motor's.
import {
  freshAttemptGrip, gripExhaustionFatiguePenalty, cleanRangeWorldUnits, climbingSpeedMultiplier, liveClimbingSkill,
  MAXIMUM_TRACKED_DISTANCE_PER_FIXED_UPDATE, MOVEMENT_DISTANCE_EPSILON, STATIONARY_DRAIN_FRACTION, WALL_JUMP_GRIP_COST_MULTIPLIER,
} from './climbOverhaulBalance.js';

const F = Math.fround;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Vector3.Distance, in float. */
export const distance = (a, b) => { const dx = F(F(a[0]) - F(b[0])); const dy = F(F(a[1]) - F(b[1])); const dz = F(F(a[2]) - F(b[2])); return F(Math.sqrt(F(F(F(dx * dx) + F(dy * dy)) + F(dz * dz)))); };

export const EPISODE = Object.freeze({ Inactive: 0, Attached: 1, Recoverable: 2, ExhaustedFreefall: 3 });
export const DEFAULT_SETTINGS = Object.freeze({
  finiteGrip: true, gripDrainMult: 1, slipChanceMult: 1, fatigueAttrition: true, enhancedWallJump: true, responsiveEntry: true,
  showGripMeter: true, showGripPercentage: false,
});

/** deps = { settings: () => DEFAULT_SETTINGS' shape, liveSkill: () => the live Climbing, fatigue: () => { current, max }
 *  or null, spendFatigue: (n) => void }. */
export class ClimbEpisode {
  constructor({ settings = () => DEFAULT_SETTINGS, liveSkill = () => 1, fatigue = () => null, spendFatigue = () => {} } = {}) {
    this.deps = { settings, liveSkill, fatigue, spendFatigue };
    this.finiteGrip = true;
    this.responsiveEntry = true;
    this.wallJumpRegrabPending = false;
    this.reportedLargePositionDelta = false;
    this.reset();
  }

  get exhausted() { return this.state === EPISODE.ExhaustedFreefall; }
  get active() { return this.state === EPISODE.Attached || this.state === EPISODE.Recoverable; }

  /** ResetEpisode; the deferred settings read Forward as the input manager has it. */
  reset(forwardHeld = false) {
    this.state = EPISODE.Inactive;
    this.grip = 1;
    this.previousIsClimbing = false;
    this.previousIsSlipping = false;
    this.wallJumpRegrabPending = false;
    this.positionInitialized = false;
    this.lastPosition = [0, 0, 0];
    this.applyDeferredSettings(false, forwardHeld);
  }

  /** ApplyDeferredSettingsIfSafe: FiniteGrip changes between episodes, the entry timing with no wall held either. */
  applyDeferredSettings(isClimbing, forwardHeld) {
    const s = this.deps.settings();
    if (this.state === EPISODE.Inactive && !isClimbing) this.finiteGrip = s.finiteGrip !== false;
    if (this.state === EPISODE.Inactive && !isClimbing && !forwardHeld) this.responsiveEntry = s.responsiveEntry !== false;
  }

  record(pos, isClimbing, isSlipping) {
    this.positionInitialized = true;
    this.lastPosition = [pos[0], pos[1], pos[2]];
    this.previousIsClimbing = !!isClimbing;
    this.previousIsSlipping = !!isSlipping;
  }

  /** BeginEpisode: the fresh grip (1 without the attrition; 0 is an exhausted fall at once - answers the stop). */
  begin(isSlipping) {
    const s = this.deps.settings();
    const f = this.deps.fatigue();
    this.grip = this.finiteGrip && s.fatigueAttrition !== false ? (f ? freshAttemptGrip(f.current, f.max) : 0) : 1;
    if (!(this.grip > 0)) {
      this.grip = 0;
      this.state = EPISODE.ExhaustedFreefall;
      return true;
    }
    this.state = isSlipping ? EPISODE.Recoverable : EPISODE.Attached;
    return false;
  }

  /** SpendGrip: the grip less the amount, clamped; at 0 the exhausted fall, the fatigue cost and a stop (answered). */
  spendGrip(amount) {
    if (!this.finiteGrip || !(amount > 0) || this.state === EPISODE.ExhaustedFreefall) return false;
    this.grip = clamp01(F(F(this.grip) - F(amount)));
    if (this.grip > 0) return false;
    this.grip = 0;
    this.state = EPISODE.ExhaustedFreefall;
    this.applyExhaustionPenalty();
    return true;
  }

  applyExhaustionPenalty() {
    if (!this.finiteGrip || this.deps.settings().fatigueAttrition === false) return;
    const f = this.deps.fatigue();
    if (!f) return;
    const penalty = gripExhaustionFatiguePenalty(f.max);
    if (penalty > 0) this.deps.spendFatigue(penalty);
  }

  /** DrainGripForTravel: the distance since the last sample over the clean range (an implausible jump ignored, a
   *  stationary climber a quarter of the climb speed's worth when allowed), times the multiplier and the pane's. */
  drainForTravel(pos, allowStationary, multiplier, { dt = 0, speed = 0 } = {}) {
    if (!this.finiteGrip) return false;
    const skill = liveClimbingSkill(this.deps.liveSkill());
    const range = cleanRangeWorldUnits(skill);
    if (!(range > 0)) return false;
    const dist = distance(this.lastPosition, pos);
    let travel;
    if (dist > MAXIMUM_TRACKED_DISTANCE_PER_FIXED_UPDATE) { travel = 0; this.reportedLargePositionDelta = true; }
    else if (dist > MOVEMENT_DISTANCE_EPSILON) travel = dist;
    else if (!allowStationary) travel = 0;
    else travel = F(F(F(F(Math.max(0, F(F(speed) / 3))) * climbingSpeedMultiplier(skill)) * F(dt)) * STATIONARY_DRAIN_FRACTION);
    return this.spendGrip(F(F(F(F(travel) / range) * F(multiplier)) * F(this.deps.settings().gripDrainMult ?? 1)));
  }

  drainGrip(pos, frame) { return this.drainForTravel(pos, true, 1, frame); }
  drainWallJumpGrip(pos, frame) { return this.drainForTravel(pos, false, WALL_JUMP_GRIP_COST_MULTIPLIER, frame); }

  /** ShouldEndEpisode: the ground, a levitation, a ride, a swim, a mount, or Forward released (the advanced climb's
   *  hang and its eject are off-road here, so the release ends it). */
  shouldEnd({ grounded, levitating = false, riding = false, swimming = false, onFoot = true, forwardHeld = false }) {
    if (grounded) return true;
    if (levitating) return true;
    if (riding || swimming) return true;
    if (!onFoot) return true;
    return !forwardHeld;
  }

  /** FixedUpdate over the classic machine's step. c = { isClimbing, isSlipping, grounded, pos, dt, speed, levitating,
   *  riding, swimming, onFoot, forwardHeld, wallEject, jumpPressed }. Answers { stop } - the motor's StopClimbing. */
  fixedUpdate(c) {
    let stop = false;
    this.applyDeferredSettings(c.isClimbing, c.forwardHeld);
    const { isClimbing, isSlipping, grounded, pos } = c;
    if (!this.positionInitialized) {
      this.record(pos, isClimbing, isSlipping);
      if (isClimbing && this.state === EPISODE.Inactive) stop = this.begin(isSlipping);
      return { stop };
    }
    if (this.state === EPISODE.ExhaustedFreefall) {
      if (isClimbing) stop = true;
      if (grounded) this.reset(c.forwardHeld);
      this.record(pos, false, isSlipping);
      return { stop };
    }
    if (this.state === EPISODE.Inactive) {
      if (isClimbing) stop = this.begin(isSlipping);
      this.record(pos, isClimbing, isSlipping);
      return { stop };
    }
    const s = this.deps.settings();
    if (isClimbing) {
      const justRegrabbed = !this.previousIsClimbing && this.state === EPISODE.Recoverable;
      const recoveredSlip = this.previousIsClimbing && this.previousIsSlipping && !isSlipping;
      const regrabOrRecovery = justRegrabbed || recoveredSlip;
      if (regrabOrRecovery && this.wallJumpRegrabPending) {
        stop = this.drainWallJumpGrip(pos, c) || stop;
        this.wallJumpRegrabPending = false;
      }
      if (this.state !== EPISODE.ExhaustedFreefall) {
        if (isSlipping) this.state = EPISODE.Recoverable;
        else {
          this.state = EPISODE.Attached;
          if (!regrabOrRecovery) stop = this.drainGrip(pos, c) || stop;
        }
      }
    } else if (this.previousIsClimbing) {
      if (c.wallEject && s.enhancedWallJump !== false) {
        this.state = EPISODE.Recoverable;
        this.wallJumpRegrabPending = !!c.jumpPressed;
        if (this.wallJumpRegrabPending) stop = this.drainWallJumpGrip(pos, c) || stop;
      } else if (c.wallEject) {
        this.state = EPISODE.Recoverable;
      } else if (this.shouldEnd(c)) {
        this.reset(c.forwardHeld);
      } else {
        this.state = EPISODE.Recoverable;
      }
    } else if (this.state === EPISODE.Recoverable) {
      if (this.wallJumpRegrabPending && !grounded) stop = this.drainWallJumpGrip(pos, c) || stop;
      if (grounded) this.reset(c.forwardHeld);
    }
    this.record(pos, isClimbing && !stop, isSlipping);
    return { stop };
  }

  /** GetSaveData: an active climb's grip - only under DFU's AdvancedClimbing, which the port never runs. */
  saveRecord(isClimbing, advancedClimbing = false) {
    const active = advancedClimbing && this.active && !!isClimbing;
    return { ActiveClimb: active, Grip: active ? this.grip : 1 };
  }

  /** RestoreSaveData: onto a climb in progress the saved grip, else a reset. */
  restore(saved, { isClimbing = false, isSlipping = false, pos = [0, 0, 0] } = {}) {
    if (!isClimbing) { this.reset(); return; }
    let grip = 1;
    if (saved?.ActiveClimb && Number.isFinite(saved.Grip) && saved.Grip > 0) grip = clamp01(F(saved.Grip));
    this.grip = grip;
    this.state = isSlipping ? EPISODE.Recoverable : EPISODE.Attached;
    this.record(pos, isClimbing, isSlipping);
  }
}
