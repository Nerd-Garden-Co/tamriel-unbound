// The fixed clock is the studio's: frames are counted where they reach a drawn frame's foot, the hook every host pays after its last draw.

import { holdFixed, releaseClock, oweFrames, clockHeld, fixedDt, framesOwed } from '../../systems/directorClock.js';
import { oweToFrameFoot } from '../../ui/screenshot.js';
import { fail } from './errors.js';

export function createClock(ctx) {
  let frame = 0;
  const waiters = [];
  const foots = new Set();
  let live = true;
  const foot = () => {
    if (!live) return;
    frame++;
    for (const fn of foots) { try { fn(frame); } catch (e) { console.warn('[director] a frame-foot hook threw:', e?.message ?? e); } }
    for (let i = waiters.length - 1; i >= 0; i--) if (frame >= waiters[i].target) waiters.splice(i, 1)[0].resolve(frame);
    oweToFrameFoot(foot);
  };
  oweToFrameFoot(foot);
  const step = (n) => {
    if (!clockHeld()) fail('E_STATE', 'the clock is not held', { fix: 'clock.fixed first' });
    const target = frame + n;
    oweFrames(n);
    return new Promise((resolve) => waiters.push({ target, resolve }));
  };
  const mode = () => (clockHeld() ? 'fixed' : 'free');
  const now = () => ({ frame, mode: mode(), fps: clockHeld() ? 1 / fixedDt() : null, owed: framesOwed(), still: !!ctx.host.still });
  return {
    frame: () => frame,
    dispose() { live = false; },
    /** A hook paid at every drawn frame's foot, after the draw and before the task ends (the buffer still readable). */
    onFoot(fn) { foots.add(fn); return () => foots.delete(fn); },
    step,
    commands: {
      'clock.fixed': ({ fps }) => { holdFixed(fps); return { fps, frame }; },
      'clock.real': () => { releaseClock(); return { frame }; },
      'clock.step': async ({ n }) => ({ frame: await step(n) }),
      'clock.now': () => now(),
      'clock.still': ({ on }) => { ctx.host.still = on; return { still: !!ctx.host.still }; },
      'clock.seek': async ({ frame: f }) => {
        if (f < frame) fail('E_RANGE', `frame ${f} is behind ${frame}: the engine cannot rewind`, { fix: 'session.reload, then clock.fixed and clock.step to the frame' });
        if (f === frame) return { frame };
        return { frame: await step(f - frame) };
      },
    },
  };
}
