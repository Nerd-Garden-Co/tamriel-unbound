// @ts-check
// A server foe played out as a peer is: the session's NET-SMOOTH law (net/online.js `_arrive` + `tick`, its pure pieces
// exported beside it) over one foe's poses, so a foe and a player walking side by side move by the same law - one
// source here (the gateway), so none of the relay's source-room choosing. What differs is the cushion's floor: the
// server sends a near foe every tick and a far one every few ticks, so the cushion is never under the near or the far
// buffer (FEEL-GUIDE 6, "never under 2 x cadence"), whatever the line's jitter says. Positions stay in the server's
// metres; the host places them. The newest pose is fed as it lands; the drawn pose is read once a frame.
import { cadenceOf, cushionOf, segmentFor, rateFor, poseAlong, poseChanged, GAP_MIN_MS, GAP_MAX_MS, PAUSE_MS, CADENCE_SAMPLES, PATH_MAX, POSE_HZ, SNAP_SCENE_UNITS, SHOWN_MOVE_HOLD_MS } from '../net/online.js';
import { foeTun } from './serverFoesTunables.js';

/** @typedef {{ x: number, y: number, z: number, yaw: number, pitch: number, mv: number }} FoePose */
/** @typedef {{ pose: FoePose|null, shown: FoePose|null, drawn: FoePose|null, drawnAt: number, path: {pose: FoePose, c: number}[]|null, cur: number, rate: number, playAt: number|null, cadence: number[], gap: number|null, movedAt: number|null }} Playout */

/** @returns {Playout} */
export const createPlayout = () => ({ pose: null, shown: null, drawn: null, drawnAt: 0, path: null, cur: 0, rate: 1, playAt: null, cadence: [], gap: null, movedAt: null });

/** The cushion's floor for a foe `distM` metres from me: the server's near radius decides which, because it decides how
 *  often the foe is sent. @param {number} distM @param {any} [tun] */
export function cushionFloorMs(distM, tun = null) {
  return Number.isFinite(distM) && distM <= foeTun(tun, 'foes.partd.near_r') ? foeTun(tun, 'net.foe_playout_ms') : foeTun(tun, 'net.foe_playout_far_ms');
}

/** A row's pose in the play-out's shape. @param {any} e @returns {FoePose} */
export const foePose = (e) => ({ x: e.x, y: e.y, z: e.z, yaw: Number.isFinite(e.yaw) ? e.yaw : 0, pitch: 0, mv: e.mv | 0 });

/** online.js `_play`: the cursor moved on to `now` at its rate; waypoints behind it let go. @param {Playout} p @param {number} now */
function play(p, now) {
  if (!p.path?.length) return;
  const end = p.path[p.path.length - 1].c;
  p.cur = Math.min(end, (p.cur ?? 0) + Math.max(0, now - (p.playAt ?? now)) * (p.rate ?? 1));
  p.playAt = now;
  while (p.path.length > 1 && p.path[1].c <= p.cur) p.path.shift();
}

const groundDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** online.js `_arrive` (untimed, one source): a pose heard at `now`, the cushion never under `floorMs`. The first pose
 *  stands the foe where it says; the same pose again is seen, not re-eased; a jump past the snap distance snaps.
 *  @param {Playout} p @param {FoePose} pose @param {number} now @param {number} floorMs */
export function arrive(p, pose, now, floorMs) {
  if (!p.pose) { p.pose = pose; p.shown = { ...pose }; return; }
  if (!poseChanged(p.pose, pose)) return;
  const since = p.movedAt != null ? now - p.movedAt : null;
  if (since != null && since >= GAP_MIN_MS && since <= PAUSE_MS) {
    p.cadence.push(Math.min(GAP_MAX_MS, since));
    if (p.cadence.length > CADENCE_SAMPLES) p.cadence.shift();
    p.gap = cadenceOf(p.cadence);
  }
  const wasMoving = !!(p.pose.mv | 0);
  p.movedAt = now;
  play(p, now);
  const shown = (p.path?.length ? poseAlong(p.path, p.cur) : null) ?? p.shown ?? pose;
  if (groundDist(shown, pose) > SNAP_SCENE_UNITS) {
    p.path = [{ pose: { ...pose }, c: 0 }]; p.cur = 0; p.rate = 1; p.playAt = now;
    p.pose = pose; p.shown = { ...pose };
    return;
  }
  const cadence = p.gap ?? 1000 / POSE_HZ;
  if (!p.path?.length) { p.path = [{ pose: { ...shown }, c: 0 }]; p.cur = 0; p.playAt = now; }
  const end = p.path[p.path.length - 1].c, seg = segmentFor(since, cadence, wasMoving);
  p.path.push({ pose: { ...pose }, c: end + seg });
  if (p.path.length > PATH_MAX) p.path.splice(2, p.path.length - PATH_MAX);
  p.rate = rateFor(end + seg - p.cur, Math.max(cushionOf(p.cadence, cadence), floorMs), cadence, seg);
  p.pose = pose;
}

/** online.js `tick`'s per-peer step: the pose drawn now along the path, and RUN-IN-PLACE's word - a drawn place that has
 *  not moved for SHOWN_MOVE_HOLD_MS reads standing, whatever the last pose said. Null before any pose.
 *  @param {Playout} p @param {number} now */
export function drawnAt(p, now) {
  if (!p.pose) return null;
  if (!p.path?.length) { p.path = [{ pose: { ...(p.shown ?? p.pose) }, c: 0 }]; p.cur = 0; p.rate = 1; p.playAt = now; }
  play(p, now);
  const was = p.drawn, s = /** @type {FoePose} */ (poseAlong(p.path, p.cur));
  if (!was || s.x !== was.x || s.y !== was.y || s.z !== was.z) p.drawnAt = now;
  else if (s.mv && now - p.drawnAt >= SHOWN_MOVE_HOLD_MS) s.mv = 0;
  p.shown = p.drawn = s;
  return s;
}
