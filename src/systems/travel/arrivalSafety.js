// @ts-check
// A jump must never leave the player stuck where it put them, nor unable to travel again: the arrival's build is
// bounded, a failed arrival lands the traveller back where they set out, and for a short while after a landing the body
// is stood clear of any solid the late colliders close round it.
import { heldInSolid, standClear } from '../../player/enterExit.js';
import { clearTravelHint } from '../../net/travelHint.js';
import { t } from '../textManager.js';

// the Rust twin declares the same names in tuo_tunables (world.travel.arrival.*)
export const ARRIVAL_TUNABLES = Object.freeze({
  'world.travel.arrival.build_timeout_s': 60,
  'world.travel.arrival.settle_s': 10,
  'world.travel.arrival.settle_max_s': 30,
  'world.travel.arrival.settle_every_s': 0.25,
  'world.travel.arrival.settle_walked_m': 2,
  'world.travel.arrival.tries': 2,
  'world.travel.arrival.stand_wait_s': 60,
});

// every refusal says why: a journey refused while the last one still landed left a silent black screen
export const travelBusyText = () => t('travel.busy', 'You cannot travel yet - the last journey has not settled.');
export const journeyLostText = (back) => (back
  ? t('travel.lostBack', 'The way was lost - you are back where you set out.')
  : t('travel.lost', 'The way was lost - the journey did not reach its end.'));
export const journeyStoodText = () => t('travel.lostStood', 'The way was lost - you are set down on the nearest open ground.');
export const unstuckBusyText = () => t('unstuck.busy', 'You cannot use /unstuck while a journey is still landing - try again in a moment.');

export class ArrivalTimeout extends Error {
  constructor(seconds) {
    super(`world.travel.arrival.build_timeout_s ${seconds}`);
    this.name = 'ArrivalTimeout';
  }
}

// a stalled asset fetch kept the arrival waiting, and every mover refusing, until a reload; the build itself is never
// cancelled, so one that lands after the bound is offered to setLateBuild: the way back moved the frame, and a pixel
// published into it stands with nothing left to unload it
let _lateBuild = null;
export function setLateBuild(onLate) { _lateBuild = onLate; }
export function arrivalWithin(build, seconds = ARRIVAL_TUNABLES['world.travel.arrival.build_timeout_s'], timers = globalThis) {
  let timer = null, timedOut = false;
  const late = new Promise((_, reject) => { timer = timers.setTimeout(() => { timedOut = true; reject(new ArrivalTimeout(seconds)); }, seconds * 1000); });
  Promise.resolve(build).then((entry) => {
    if (!timedOut) return;
    try { _lateBuild?.(entry); } catch (e) { console.warn('[travel] a build that landed past its bound could not be let go:', e?.message ?? e); }
  }, (e) => { if (timedOut) console.warn('[travel] the build that missed its bound failed:', e?.message ?? e); });
  return Promise.race([build, late]).finally(() => timers.clearTimeout(timer));
}

// THE WAY BACK, the party journey's own return for every jump: `departure` is { pixel, native, y, yaw } in natives and
// the compensation-free height, since the frame moves under a jump. A way back that fails too left the body where both
// failures put it: it is set down on open ground by the departure once that ground has built (the stand below). The
// answer is whether it landed.
export async function landBack(teleport, state, departure) {
  clearTravelHint();   // the jump that sent it back failed: its word names no landing, and a way back that lands where it set out leaves no gap for the pose to spend it on
  try {
    await teleport(departure.pixel.x, departure.pixel.y, null, {
      resolveArrival: () => {
        const [lx, lz] = state.localFromWorld(departure.native.x, departure.native.z);
        return { pos: [lx, departure.y + state.compensation[1], lz], yaw: departure.yaw };
      },
    });
    return true;
  } catch (e) {
    console.warn('[travel] the way back failed too:', e?.message ?? e);
    _stand?.({ x: departure.native.x, z: departure.native.z });
    return false;
  }
}

// A jump that failed with no departure to go back to (a body not walking has none): landBack's clear is still owed, as no
// pose follows the failure to spend the word
export async function landBackOrClear(teleport, state, departure) {
  if (departure) return landBack(teleport, state, departure);
  clearTravelHint();
  return false;
}

// A JUMP WITH NO WAY BACK - a respawn, a load, a quest's site, the abyss, the court's release, the Hour's steps, the
// cemetery: a dead body or a session start has no departure worth going back to, and a failed arrival left the body
// unplaced in the new pixel's frame. Tried once more (a build past the bound is still running and the second try waits
// on that same build; a teardown that threw once may run clean the second time), then set down on open ground once the
// world under it has built (the travel host's stand). Answers whether the jump arrived; the caller says the stand, and
// claims no arrival before it.
let _stand = null;
export function setArrivalStand(stand) { _stand = stand; }
export async function arriveOrStand(jump, native = null, tries = ARRIVAL_TUNABLES['world.travel.arrival.tries']) {
  for (let n = 1; n <= tries; n++) {
    try {
      await jump();
      return true;
    } catch (e) {
      console.warn(`[travel] the arrival failed (${n} of ${tries}):`, e?.message ?? e);
    }
  }
  clearTravelHint();
  _stand?.(native);
  return false;
}

// THE SETTLE. A landing is tested against the pixel it waited on, but a neighbour's rock and the structures that stand
// on later frames (quays, farms, carts, the rite circle, the gate) can close round the body after it stood. Until the
// ring has built, and only while the body stays about where the first frame found it (a Recall's anchor, a ship's deck
// are stood after the core's own landing), a body a solid holds is stood clear once.
export function createArrivalSettle({ collider, player, queue, now, dry = null, tunables = ARRIVAL_TUNABLES }) {
  const settleS = tunables['world.travel.arrival.settle_s'], maxS = tunables['world.travel.arrival.settle_max_s'];
  const everyS = tunables['world.travel.arrival.settle_every_s'], walkedM = tunables['world.travel.arrival.settle_walked_m'];
  let armed = null;
  return {
    arm() { armed = { at: null, since: now(), next: 0 }; },
    disarm() { armed = null; },
    get armed() { return !!armed; },
    frame() {
      if (!armed) return null;
      const nowS = now(), age = nowS - armed.since;
      if (age > maxS || (age > settleS && !queue().length)) { armed = null; return null; }
      if (nowS < armed.next) return null;
      armed.next = nowS + everyS;
      const p = player.pos;
      if (!armed.at) armed.at = [p[0], p[1], p[2]];
      else if (Math.hypot(p[0] - armed.at[0], p[2] - armed.at[2]) > walkedM) { armed = null; return null; }
      if (!heldInSolid(collider, p)) return null;
      armed = null;
      const to = standClear(collider, p, { dry });
      if (to === p) return null;
      player.spawn(to[0], to[1], to[2]);
      return to;
    },
  };
}
