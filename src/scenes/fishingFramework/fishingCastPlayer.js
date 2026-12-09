// @ts-check
// HoldAndReleaseCoRoutine [IL_1f98] as a machine stepped once a rendered frame (each `yield null` of the
// coroutine is one frame): frame 0 shown while the button settles, nothing while it is held, the two release frames,
// the throw (CastRod) on the frame the swing's first picture is set, the swing out and back, then the picture the
// rod keeps. The hold's clock runs from the frame the idle frames end to the one that finds the button up, as
// Time.time is read at both ends.
import { castSchedule } from '../../systems/fishing/fishingCast.js';

export function newCastPlayer() {
  return { phase: 'off', premium: false, steps: /** @type {any[]} */ ([]), step: 0, frame: 0, picture: /** @type {string|null} */ (null), holdSeconds: 0, casted: /** @type {boolean|null} */ (null), schedule: /** @type {any} */ (null) };
}

export const castActive = (p) => p.phase !== 'off';

/** The button pressed with the rod out and the line in: the coroutine starts, its first frame shown this frame. */
export function beginCast(p, premium) {
  const s = castSchedule(!!premium);
  p.phase = 'idle';
  p.premium = !!premium;
  p.schedule = s;
  p.steps = [...s.release, 'throw', ...s.swing];
  p.step = 0;
  p.frame = 0;
  p.holdSeconds = 0;
  p.casted = null;
  p.picture = s.idle.picture;
}

/**
 * One frame. `throwNow` on the frame CastRod runs (the host releases the cast then); `done` on the frame the
 * coroutine ends, `picture` then the one the rod keeps.
 * @param {ReturnType<typeof newCastPlayer>} p
 * @param {{ dt: number, mouse0Held: boolean }} input
 */
export function castPlayerFrame(p, { dt, mouse0Held }) {
  const out = { throwNow: false, done: false };
  if (p.phase === 'off') return out;
  const s = p.schedule;
  if (p.phase === 'idle') {
    if (p.frame < s.idle.frames) { p.picture = s.idle.picture; p.frame++; return out; }
    // holdStartTime is read on this frame; the button is first asked on the next
    p.phase = 'held';
    p.picture = null;
    p.holdSeconds = 0;
    return out;
  }
  if (p.phase === 'held') {
    p.picture = null;
    p.holdSeconds += dt;
    if (mouse0Held) return out;
    p.phase = 'play';
    p.step = 0;
    p.frame = 0;
  }
  while (p.step < p.steps.length && p.steps[p.step] === 'throw') { out.throwNow = true; p.step++; }
  if (p.step >= p.steps.length) {
    p.phase = 'off';
    p.picture = p.casted ? s.after.cast : s.after.refused;
    out.done = true;
    return out;
  }
  const st = p.steps[p.step];
  p.picture = st.picture;
  p.frame++;
  if (p.frame >= st.frames) { p.step++; p.frame = 0; }
  return out;
}
