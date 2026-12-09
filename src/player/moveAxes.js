// AUDIT 28 W8 - MOVEMENT ACCELERATION: InputManager.ApplyHorizontalForce
// / ApplyVerticalForce / ApplyFriction (MIT, Daggerfall Workshop,
// InputManager.cs:50, :478-482, :1445-1497, :1840-1852), wired from
// Controls/MovementAcceleration at :432. Without it the classic "just
// go / just stop": the axis IS the held difference (autorun the latch
// under it, InputManager.cs:542-545, the keys over it - :548's
// FindKeyboardActions is the later write).
//
// with it the axis
// slews toward that same classic value - up to full in ACCEL_S, down
// to rest in DECEL_S (RUN_DECEL_S from a run), a reversal through zero
// in DECEL_S then on to the other rail in ACCEL_S (player/feelMove.js
// slewAxis). DFU's 9.8/s forces with their impulse flags summed two
// forces for autorun + MoveForwards, held the axis still under two
// opposing keys and slowed a reversal at twice the rate: one target and
// one slew is the time the guide names, whatever keys made it.
//
// Classic mode with two opposing keys held: DFU's forces run in the
// keybind dictionary's iteration order, so "last wins" is whichever
// bind enumerates last - unspecified. The port's shipped answer is
// the neutral difference (forward - backward = 0), kept as it was.

import { getBool } from '../systems/settings/settings.js';
import { feelMoveRow, slewAxis } from './feelMove.js';
import { riderHandling } from './speedPays.js';

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

// InputManager's NegVerticalLimit / NegHorizontalLimit /
// PosHorizontalLimit (:130-134 of EnhancedRiding.cs set them while
// riding) - the axes are clamped to them after the frame's forces. A
// registered provider answers { negVertical, negHorizontal, posHorizontal }
// each frame, or null for 1 / 1 / 1.
let _limits = null;
export function setAxisLimitsProvider(fn) { _limits = typeof fn === 'function' ? fn : null; }
const clampAxes = (axes) => {
  const l = _limits?.();
  if (!l) return axes;
  return { forward: clamp(axes.forward, -(l.negVertical ?? 1), 1), strafe: clamp(axes.strafe, -(l.negHorizontal ?? 1), l.posHorizontal ?? 1) };
};

let _rideForces = null;
export function setRideForcesProvider(fn) { _rideForces = typeof fn === 'function' ? fn : null; }

export class MoveAxes {
  constructor() {
    this.horizontal = 0;   // strafe: right +, left -
    this.vertical = 0;     // forward +, backward -
  }

  /**
   * One Update: the classic target from the held keys, the latch and the stick, slewed toward under acceleration.
   * @param {number} dt - Time.deltaTime
   * @param {{forwards?:boolean, backwards?:boolean, left?:boolean, right?:boolean, autorun?:boolean, running?:boolean, riding?:boolean, riderSpeed?:number, analog?:{x:number,y:number}|null}} held
   *   `analog` is TI2's stick reading (ui/touch/touchLook.js analogAxes): x
   *   strafe right +, y forward +, each -1..1. InputManager.Update's
   *   JOYSTICK arm, beside :548's FindKeyboardActions: the force's
   *   scale is the axis's own reading rather than the keyboard's +/-1,
   *   so under acceleration the axis climbs toward the throw and
   *   without it the axis IS the throw. A non-zero analog component
   *   REPLACES that axis's key forces for the frame - the touch layer
   *   synthesizes the stick's keys too (for the anim and reportInput),
   *   and summing both would count one thumb twice. Under acceleration
   *   the axis slews toward the throw and settles there. `running` (the
   *   motor's run) takes the run's longer stop, `riding` the horse's long
   *   ramp (FEEL-GUIDE 3.7: the one place a long ramp is right), which a quicker rider's hands shorten (`riderSpeed`,
   *   the rider's live Speed, when the host hands it: speedPays.js riderHandling).
   * @returns {{forward:number, strafe:number}} the motor's axes
   */
  update(dt, held, { acceleration = getBool('Controls', 'MovementAcceleration') } = {}) {
    const ride = _rideForces?.(dt, held);
    if (ride) {
      this.horizontal = ride.strafe;
      this.vertical = ride.forward;
      return clampAxes({ forward: this.vertical, strafe: this.horizontal });
    }
    const ax = held.analog ? clamp(Number(held.analog.x) || 0, -1, 1) : 0;
    const ay = held.analog ? clamp(Number(held.analog.y) || 0, -1, 1) : 0;
    const strafe = ax !== 0 ? ax : (held.right ? 1 : 0) - (held.left ? 1 : 0);
    const forward = ay !== 0 ? ay : (held.forwards || held.backwards)
      ? ((held.forwards ? 1 : 0) - (held.backwards ? 1 : 0))
      : (held.autorun ? 1 : 0);
    if (!acceleration) {
      this.horizontal = strafe;
      this.vertical = forward;
    } else {
      const accelS = held.riding ? feelMoveRow('mountAccelS') / riderHandling(held.riderSpeed) : feelMoveRow('accelS');
      const decelS = feelMoveRow(held.riding ? 'mountDecelS' : (held.running ? 'runDecelS' : 'decelS'));
      this.horizontal = slewAxis(this.horizontal, strafe, dt, accelS, decelS);
      this.vertical = slewAxis(this.vertical, forward, dt, accelS, decelS);
    }
    return clampAxes({ forward: this.vertical, strafe: this.horizontal });   // InputManager's limits
  }
}
