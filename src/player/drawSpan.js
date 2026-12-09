// @ts-check
// FEEL-GUIDE section 2: a body that steps at a fixed rate, drawn where its last step left it, stands still between steps
// on a faster screen and jumps at each one. Drawn between its last two steps at the frame's share of the next, it moves
// every frame. One law for every fixed-step body; the Rust twin is tuo-characters enemy/motor/drawn.rs DrawSpan.
import { PlayerMotor, ODOMETER_MAX_SPEED } from './motor.js';

/** The player eye's snap guard (motor.js eyeAt): a span no body covers in one step, or a body moved since the update
 *  that ended at `end` (a seat, a host's placement), was placed, and sweeping across a placement draws it where it
 *  never was. */
export function drawSpan(cur, prev, end, alpha, step, out = [0, 0, 0]) {
  const dx = cur[0] - prev[0], dy = cur[1] - prev[1], dz = cur[2] - prev[2];
  const span = Math.max(PlayerMotor.SNAP_SPAN, ODOMETER_MAX_SPEED * step);
  const placed = end[0] !== cur[0] || end[1] !== cur[1] || end[2] !== cur[2] || dx * dx + dy * dy + dz * dz > span * span;
  const a = placed ? 1 : Math.max(0, Math.min(1, alpha ?? 1));
  out[0] = prev[0] + dx * a; out[1] = prev[1] + dy * a; out[2] = prev[2] + dz * a;
  return out;
}

const put = (v, at) => { v[0] = at[0]; v[1] = at[1]; v[2] = at[2]; };

/** Latched before every step, so a frame of many steps lerps across its last one only; the drawn point is one array
 *  refreshed per call, so a batch holding it draws this frame's. */
export class DrawSpan {
  constructor(at, step) {
    this.step = step;
    this.prev = [at[0], at[1], at[2]];
    this.end = [at[0], at[1], at[2]];
    this.alpha = 0;
    this.out = [at[0], at[1], at[2]];
  }

  latch(at) { put(this.prev, at); put(this.end, at); }

  close(at, acc) { put(this.end, at); this.alpha = Math.min(1, acc / this.step); }

  stand(at) { this.latch(at); this.alpha = 0; }

  /** A recentre moves every end, or the next frame would read it as a placement and drop the lerp. */
  offset(d) {
    for (const v of [this.prev, this.end, this.out]) { v[0] += d[0]; v[1] += d[1]; v[2] += d[2]; }
  }

  at(cur) { return drawSpan(cur, this.prev, this.end, this.alpha, this.step, this.out); }
}
