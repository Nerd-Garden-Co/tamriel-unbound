// THE THIRD-PERSON PULL-IN'S EASE-OUT: a wall between the focal and the camera pulls the camera in at once -
// it must never stand inside the wall - but the way back out is eased, slower than the follow, so a camera grazing a
// corner or a doorway breathes out instead of snapping back the frame the wall is gone. Both third-person cameras (the
// Eye of the Beholder's and the Morrowind one) take their distance through it.

export const PULL_IN_RECOVER_TAU_S = 0.3;
/** Within this of the wanted distance the camera is all the way out, and free again. */
export const PULL_IN_FREE_M = 1e-4;

/**
 * The camera's allowed distance from its focal this frame. `reach` the last frame's (null: free), `want` the distance it
 * would stand at, `wall` the nearest a cast allows (Infinity: none), `dt` seconds - null keeps the instant recovery for
 * a host that hands no clock. Answers `{ reach, dist }`: the next frame's state and the distance to stand at now.
 */
export function pullInReach(reach, want, wall, dt) {
  const w = Number.isFinite(wall) ? Math.max(0, wall) : Infinity;
  const goal = Math.min(want, w);
  if (w < want && (reach == null || w < reach)) return { reach: w, dist: w };
  if (reach == null || dt == null) return { reach: w < want ? w : null, dist: goal };
  const r = reach + (goal - reach) * (1 - Math.exp(-Math.max(0, Number(dt) || 0) / PULL_IN_RECOVER_TAU_S));
  if (r >= want - PULL_IN_FREE_M) return { reach: null, dist: goal };
  return { reach: r, dist: Math.min(r, goal) };
}
