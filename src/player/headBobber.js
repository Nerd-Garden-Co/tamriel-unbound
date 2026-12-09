// AUDIT 28 W10 - HEAD BOBBING: HeadBobber.cs (MIT, Daggerfall Workshop),
// whole. Controls/HeadBobbing ships True: DFU's camera bobs and nods as
// you walk, dips and rises on a landing, and the port's never did.
//
// Every Update (:44-58) - off, dead, cursor-active, paused, climbing or
// airborne returns. Else the style (Swimming > Running > Crouching >
// Horse > Walking) picks the four amounts, and getNewPos (:110-150)
// walks a timer at velocity * bobSpeed (= WalkStepInterval / 2 = 1.25):
// moving - a cos/|sin| path (side sway, parabolic rise) blended from
// rest across the first PI of timer; released - a 0.5 s lerp from where
// the camera is back to rest while the timer unwinds; then the landing
// bounce (:152-192) - a 0.17 dip over 0.10 s and back, slower in water.
// The camera's LOCAL position is set and its rotation is Rotate()d by
// the nod, |sin|*nodX down and -sin*nodY yaw, degrees.
//
// The port applies the position as an offset the motor's eye adds
// (every camera and every ray in the port reads player.eye, as every
// DFU ray reads the camera transform) and the nod as a per-frame
// OFFSET on the look: PlayerMouseLook writes absolute angles each Update
// and the bobber Rotates on top, so the nod does not accumulate; the
// port removes last frame's nod before adding this frame's.
//
// FEEL-GUIDE 3.4 / 3.5: DFU's own gate returned while
// airborne, so a fall never armed the landing bounce (only water did) -
// the gate now arms it first and the dip's depth follows the speed the
// fall landed at. The bob is scaled by the player's View/Bob (0.6 by
// default: DFU's full tables read loud on a seven-inch screen) and
// zeroed by reduced motion; the walk eases in over half a stride and out
// over a quarter second; given the motor's travelled speed the bob runs
// on it, so a walk into a wall does not bob. A swimmer floats on a 0.4 Hz
// swell of 0.03 m, by the same amount. Given the motor's stride the timer
// is the stride's, never its own: the trough falls on the footfall the
// footsteps play, and the hands that pump on this timer land with them.

import { getBool, getString } from '../systems/settings/settings.js';
import { WALK_STEP_INTERVAL } from '../systems/footsteps.js';
import { motionGate } from '../systems/motionPrefs.js';   // the one reduced-motion gate every layer reads
import { BOB_EASE_IN_STRIDES, BOB_EASE_OUT_S, STRIDE_MIN_SPEED, VIEW_BOB_DEFAULT, landingDipDepth, strideBobTimer, swimEye } from './feelMove.js';

/** bobSpeed = WalkStepInterval / 2 (:41). */
export const BOB_SPEED = WALK_STEP_INTERVAL / 2;
export const END_TIMER_MAX = BOB_EASE_OUT_S;
export const BOUNCE_MAX = 0.17;
export const BOUNCE_TIMER_MAX = 0.10;
const DEG = Math.PI / 180;

/** The player's View/Bob (0..1), DFU's tables x this; VIEW_BOB_DEFAULT until the row is set. */
export function viewBobAmount() {
  const raw = getString('View', 'Bob').trim();
  const n = raw === '' ? NaN : Number(raw);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), 1) : VIEW_BOB_DEFAULT;
}

/** SetParamsForBobbingStyle (:73-108): [bobX, bobY, nodX, nodY]. */
export const BOB_STYLE = Object.freeze({
  Crouching: Object.freeze([0.08, 0.07, 0.5, 0.2]),
  Walking: Object.freeze([0.045, 0.062, 0.25, 0.1]),
  Running: Object.freeze([0.09, 0.11, 0.6, 0.15]),
  Horse: Object.freeze([0.03, 0.115, 0.2, 0.1]),
  Swimming: Object.freeze([0, 0, 0, 0]),
});

/** GetBobbingStyle (:60-71), in its priority order. */
export function bobbingStyle({ swimming, running, crouching, riding }) {
  if (swimming) return 'Swimming';
  if (running) return 'Running';
  if (crouching) return 'Crouching';
  if (riding) return 'Horse';
  return 'Walking';
}

/** Mathf.Lerp clamps t to [0, 1]. */
const lerp = (a, b, t) => a + (b - a) * Math.min(Math.max(t, 0), 1);

export class HeadBobber {
  constructor() {
    this.timer = Math.PI / 2;   // the crest: a bob UP as the foot pushes off (:31)
    this.beginTransitionTimer = 0;
    this.endTransitionTimer = 0;
    this.isStopping = false;
    this.readyToBounce = false;
    this.bounceTimerDown = 0;
    this.bounceTimerUp = 0;
    /** The camera's current local offset from rest: [right, up]. */
    this.offset = [0, 0];
    /** Last frame's applied nod [pitchDownDeg, yawDeg], removed first. */
    this.nod = [0, 0];
    this.style = 'Walking';
    this.fallVelY = 0;
    this.dipDepth = BOUNCE_MAX;
    this.swimT = 0;
    this._stridePhase = null;
  }

  /**
   * One Update. Applies the nod to `cam` as an offset and returns the
   * eye offset [right, up] in metres (also kept as this.offset).
   * @param {number} dt
   * @param {{yaw:number, pitch:number}} cam
   * @param {object} s - the frame's state (see the destructure)
   */
  update(dt, cam, {
    enabled = getBool('Controls', 'HeadBobbing'),
    health = 1, paused = false, climbing = false, grounded = true,
    swimming = false, running = false, crouching = false, riding = false, levitating = false,
    velocity = 0, moving = false,
    out = null,
    velY = null, travelSpeed = null, stride = null,
    bobAmount = viewBobAmount(), reducedMotion = motionGate().reduced,
  } = {}) {
    // Take last frame's nod back off the look (Rotate is per-frame on
    // top of PlayerMouseLook's absolute write).
    cam.pitch += this.nod[0] * DEG;
    cam.yaw -= this.nod[1] * DEG;
    this.nod = [0, 0];
    const onStride = !!stride && Number.isFinite(stride.footfalls) && Number.isFinite(stride.frac);
    let strideTurn = 0;
    if (onStride) {
      const phase = stride.footfalls + stride.frac;
      // a landing plants the stride back to its footfall: that is no ground covered, so the ease takes none of it
      strideTurn = this._stridePhase == null ? 0 : Math.max(0, phase - this._stridePhase) * Math.PI;
      this._stridePhase = phase;
      this.timer = strideBobTimer(stride);
    } else this._stridePhase = null;
    // TWO-HANDS (AUDIT): the timer, handed out for the running hands' stride - the same clock
    // the eye bobs to, so the hands pump with the feet the camera sways over; null with head bobbing off (no clock then)
    if (out) out.bobTimer = enabled ? this.timer : null;
    if (!grounded && !climbing && !levitating) this._armLanding(velY);
    if (!enabled || health < 1 || paused || climbing || !grounded) return this.offset;
    if (Number.isFinite(travelSpeed)) { velocity = travelSpeed; moving = travelSpeed > STRIDE_MIN_SPEED; }
    const amount = reducedMotion ? 0 : Math.min(Math.max(bobAmount, 0), 1);
    this.style = bobbingStyle({ swimming, running, crouching, riding });
    const [bobX, bobY, nodX, nodY] = BOB_STYLE[this.style].map((v) => v * amount);
    // getNewPos (:110-150); positions here are relative to rest.
    let posX = 0, posY = 0;
    let rotX = 0, rotY = 0;
    const timeIncrement = onStride ? strideTurn : velocity * BOB_SPEED * dt;
    const plotPath = () => [Math.cos(this.timer) * bobX, Math.abs(Math.sin(this.timer) * bobY)];
    const plotRotation = () => [Math.abs(Math.sin(this.timer) * nodX), -Math.sin(this.timer) * nodY];
    if (moving) {
      if (this.endTransitionTimer > 0) { this.endTransitionTimer = 0; if (!onStride) this.timer = Math.PI; }
      if (!onStride) this.timer += timeIncrement;
      this.beginTransitionTimer += timeIncrement;
      [posX, posY] = plotPath();
      [rotX, rotY] = plotRotation();
      if (this.beginTransitionTimer <= Math.PI * BOB_EASE_IN_STRIDES) {
        // InterpolateBeginTransition (:220-224), over half a stride (a stride is PI of the timer)
        const t = this.beginTransitionTimer / (Math.PI * BOB_EASE_IN_STRIDES);
        posX = lerp(0, posX, t); posY = lerp(0, posY, t);
      }
      this.isStopping = true;
      this.endTransitionTimer = 0;
    } else if (this.isStopping && this.endTransitionTimer <= END_TIMER_MAX) {
      if (!onStride && this.timer > 0) this.timer = Math.max(this.timer - timeIncrement, 0);
      this.beginTransitionTimer = 0;
      this.endTransitionTimer += dt;
      // InterpolateEndTransition (:214-219): from where the camera IS to rest
      const t = this.endTransitionTimer / END_TIMER_MAX;
      posX = lerp(this.offset[0], 0, t); posY = lerp(this.offset[1], 0, t);
      [rotX, rotY] = plotRotation();
    } else if (this.isStopping) {
      this.endTransitionTimer = 0;
      if (!onStride) this.timer = Math.PI;
      this.isStopping = false;
    }
    if (this.timer > Math.PI * 2) this.timer = 0;
    if (out) out.bobTimer = this.timer;
    posY = this._applySimpleBouncing(dt, posY, { grounded, swimming, climbing, levitating }, amount);
    // DFU's swimmer does not bob; the water floats it, from the stroke it entered on
    if (swimming) { this.swimT += dt; posY += swimEye(this.swimT).up * amount; } else this.swimT = 0;
    this.offset = [posX, posY];
    // Rotate(newRotation): x pitches down in Unity's frame, y turns right.
    this.nod = [rotX, rotY];
    cam.pitch -= rotX * DEG;
    cam.yaw += rotY * DEG;
    return this.offset;
  }

  /** ApplySimpleBouncing (:152-192): the y only (the x term is a no-op,
   *  `newPosition.x - newPosition.x`). */
  _applySimpleBouncing(dt, posY, { grounded, swimming, climbing, levitating }, amount = 1) {
    if (climbing || levitating) return posY;
    let upSpeed = 1, downSpeed = 1;
    if (swimming) { upSpeed = 0.40; downSpeed = 0.1; }
    if ((!grounded || swimming) && !this.readyToBounce) {
      this.readyToBounce = true;
      this.bounceTimerUp = 0;
      this.bounceTimerDown = 0;
      this.dipDepth = BOUNCE_MAX;
    } else if (this.readyToBounce && (grounded || swimming)) {
      const depth = this.dipDepth * amount;
      if (this.bounceTimerDown < BOUNCE_TIMER_MAX) {
        this.bounceTimerDown += dt * downSpeed;
        const t = this.bounceTimerDown / BOUNCE_TIMER_MAX;
        return lerp(0, -depth, t);
      } else if (this.bounceTimerUp < BOUNCE_TIMER_MAX) {
        this.bounceTimerUp += dt * upSpeed;
        const t = this.bounceTimerUp / BOUNCE_TIMER_MAX;
        return lerp(-depth, 0, t);
      } else {
        this.readyToBounce = false;
      }
    }
    return posY;
  }

  /** The airborne half of the landing: armed on the first frame off the ground, the hardest fall speed kept, so the
   *  landing dips by how hard it came down (DFU's one 0.17 m when no speed is given). */
  _armLanding(velY) {
    if (!this.readyToBounce) {
      this.readyToBounce = true;
      this.bounceTimerUp = 0;
      this.bounceTimerDown = 0;
      this.fallVelY = 0;
    }
    if (Number.isFinite(velY)) this.fallVelY = Math.min(this.fallVelY, velY);
    this.dipDepth = Number.isFinite(velY) ? landingDipDepth(this.fallVelY) : BOUNCE_MAX;
  }
}
