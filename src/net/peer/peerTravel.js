// @ts-check
// A TRAVELLING PEER IS FROZEN WHERE IT STOOD AND NOT DRAWN, from the group's `go` to its arrival.
// The interpolator (net/online.js _arrive / tick) eases a pose from where the peer is drawn; a jump past the room's
// snap bound already snaps (NET-SMOOTH 1), and a traveller that leaves the room is unmembered - so a journey across
// cells never slid. The hold closes the two gaps left: the frames between `go` and the leave (a body that walked on,
// then vanished), and a short jump inside one cell under the snap bound (eased: a slide). Pure over the session's
// peer records handed in; the host (scenes/world/travelGroup.js) applies it before the session's tick each frame.
import { TRAVEL_GROUP_TUNABLES } from '../travelGroup.js';

/** Who is travelling, and until when at the latest - a peer never heard again is unmarked by the clock. */
export function createTravellingSet({ maxMs = TRAVEL_GROUP_TUNABLES['travelGroup.travelling.maxMs'] } = {}) {
  const until = new Map();
  return {
    mark(id, now) { if (typeof id === 'string' && id) until.set(id, now + maxMs); },
    clear(id) { until.delete(id); },
    is(id, now) { const u = until.get(id); if (u == null) return false; if (now > u) { until.delete(id); return false; } return true; },
    sweep(now) { for (const [id, u] of [...until]) if (now > u) until.delete(id); },
    ids: () => [...until.keys()],
    size: () => until.size,
    clearAll() { until.clear(); },
  };
}

/** The hold: the peer's walk is one waypoint, where it is drawn now, so the session's tick draws it there again and
 *  a pose heard meanwhile is not eased toward. Returns the held place (null when the peer has none yet). */
export function holdTravelling(p) {
  if (!p) return null;
  const here = p.shown ?? p.pose ?? null;
  if (!here) return null;
  p.path = [{ pose: { ...here }, c: 0 }];
  p.cur = 0;
  p.rate = 0;
  return here;
}

/** The release at arrival: the drawn place is forgotten, so the first pose heard at the far end is taken as the place
 *  itself (the interpolator's "from" is the pose: no ease from the old place, whatever the distance). */
export function releaseTravelling(p) {
  if (!p) return;
  p.path = null;
  p.shown = null;
  p.drawn = null;
}

/** Whether a drawn step is a jump: more than the walk bound for the frame. */
export const isJump = (from, to, bound) => !!from && !!to && Math.hypot(to.x - from.x, to.z - from.z) > bound;
