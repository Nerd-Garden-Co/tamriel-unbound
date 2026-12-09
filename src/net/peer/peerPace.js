// @ts-check
// THE PACE A PEER WALKS AT, measured off its drawn pose - MWBODY1's law (it was net/peer/peerBodies.js `_place`'s own
// lines), lifted here by HT-WAIST-BACK  because a second layer reads it: DISC23-B's walkers
// (net/peer/peerRiders.js) swing a peer's lantern off the pace, as the Morrowind body's rig plays its walk clip off it.
// The pose carries no speed (`mv` is a walk-or-run bit), so the ground speed is the drawn feet's own travel, eased.

/** A drawn pose farther than this from the last (scene units) is a jump, not a stride: the pace resets. */
export const JUMP_UNITS = 5;

/**
 * One frame of the pace: eased toward the feet's travel over `dt` (`from` last frame's feet, `to` this frame's),
 * and reset by a jump (a snap, a recenter missed) rather than read as a sprint - or when there is no last frame.
 * @param {number} speed @param {ArrayLike<number>|null} from @param {ArrayLike<number>} to @param {number} dt
 * @returns {number}
 */
export function stepPeerPace(speed, from, to, dt) {
  if (!from) return 0;
  const d = Math.hypot(to[0] - from[0], to[2] - from[2]);
  // FIELD BUGS ONE-BAD-BODY: a travel that is not a finite number is a jump too - `NaN > JUMP_UNITS` is false,
  // and the eased pace took the NaN and kept it every frame after (0.8 of NaN is NaN); a pace that is not one starts over
  if (!(d <= JUMP_UNITS) || !Number.isFinite(speed)) return 0;
  return dt > 0 ? speed * 0.8 + (d / dt) * 0.2 : speed;
}

/**
 * The ground a peer's play-out cursor covers a second: the segment of its path it stands on, at the rate it plays (no
 * rate plays at 1, as online.js's play-out does). The eased feet's travel above lags a stride behind a start or a stop;
 * this is the pace the drawn pose really moves at. In the path's units, or the scene's when `toScene` is given; 0 off
 * the path's end.
 * @param {Array<{ pose: { x: number, y: number, z: number }, c: number }>|null|undefined} path @param {number} cur
 * @param {number|null|undefined} rate @param {((p: any) => ArrayLike<number>|null)|null} [toScene]
 */
export function cursorPace(path, cur, rate, toScene = null) {
  if (!Array.isArray(path) || path.length < 2 || !Number.isFinite(cur)) return 0;
  let i = -1;
  for (let k = 0; k + 1 < path.length; k++) if (path[k].c <= cur && cur < path[k + 1].c) { i = k; break; }
  if (i < 0) return 0;
  const a = path[i], b = path[i + 1], span = b.c - a.c;
  if (!(span > 0)) return 0;
  const pa = toScene ? toScene(a.pose) : [a.pose.x, a.pose.y, a.pose.z];
  const pb = toScene ? toScene(b.pose) : [b.pose.x, b.pose.y, b.pose.z];
  if (!pa || !pb) return 0;
  const d = Math.hypot(pb[0] - pa[0], pb[2] - pa[2]);
  return (d / span) * (rate ?? 1) * 1000;
}
