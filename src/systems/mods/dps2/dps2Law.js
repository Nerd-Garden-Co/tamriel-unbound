// @ts-check
// DPS2 — THE BUILD SYSTEM'S LAW (later expansion). A build, a ghost placement, and the build-mode controller.
// Pure; imports the placement and price law from the shared decor law (src/net/decorLaw.js).

import { decorPieceOf, decorPrice, DECOR_CAP, DECOR_OPS_MAX } from '../../../net/decorLaw.js';

export { DECOR_CAP };

/** DPS2: a build - validate a new piece, price it, and check the yard's cap and the owner's ops bound in one pass.
 *  Answers `{ piece, price }` on a clean build (the host pays `price` and stands it), or `{ error }` - 'piece' (bad
 *  shape), 'cap' (the yard is full, DECOR_CAP), 'ops' (no build left this hour) or 'price' (a size nobody can read).
 *  The service judges the build (one-referee); the client applies it once judged. */
export function decorBuild(raw, { count = 0, opsLeft = DECOR_OPS_MAX, radiusMetres = null } = {}) {
  if (!raw || typeof raw !== 'object') return { error: 'piece' };
  const piece = decorPieceOf(raw);
  if (!piece) return { error: 'piece' };
  if (!Number.isSafeInteger(count) || count < 0 || count >= DECOR_CAP) return { error: 'cap' };
  if (!Number.isSafeInteger(opsLeft) || opsLeft <= 0) return { error: 'ops' };
  const price = decorPrice(radiusMetres, piece.scale);
  if (price <= 0) return { error: 'price' };
  return { piece, price };
}

/** DPS2: the ghost - where a new piece would stand. `eye` + `dir` (the player's aim) + `distance` set the spot, `yaw`
 *  the facing, `scale` the size. Answers yard-frame `{ pos, rot, scale }`: pos on the floor (y = 0), snapped to the
 *  half-metre grid, yaw to 15-degree steps. Pure, so the preview and the confirm read the same place. */
export const DECOR_PLACE_SNAP = 0.5;
export const DECOR_YAW_SNAP_DEG = 15;
export function decorPlacement({ eye = [0, 0, 0], dir = [0, 0, -1], distance = 2, yaw = 0, scale = 1 } = {}) {
  const e = eye ?? [0, 0, 0];
  const d = dir ?? [0, 0, -1];
  const dist = Math.max(0, Number(distance) || 0);
  const snap = (v, s) => Math.round(v / s) * s;
  return {
    pos: [snap(e[0] + d[0] * dist, DECOR_PLACE_SNAP), 0, snap(e[2] + d[2] * dist, DECOR_PLACE_SNAP)],
    rot: [snap(Number(yaw) || 0, DECOR_YAW_SNAP_DEG), 0, 0],
    scale: Number(scale) || 1,
  };
}

/** DPS2: the build mode's controller - pure state the host drives and renders. It holds the ghost (move/turn/grow)
 *  and, on confirm, runs the build reducer against the yard's count, ops, the piece's radius and the player's gold. */
export function createDecorPlacement({ eye = [0, 0, 0], dir = [0, 0, -1], count = 0, opsLeft = DECOR_OPS_MAX, radiusMetres = null, gold = 0 } = {}) {
  let distance = 2, yaw = 0, scale = 1;
  const ghost = () => decorPlacement({ eye, dir, distance, yaw, scale });
  return {
    move: (d) => { distance = Math.max(0, Number(d) || 0); },
    turn: (deg) => { yaw += Number(deg) || 0; },
    grow: (s) => { scale = Number(s) || 1; },
    ghost,
    confirm: (raw) => {
      const built = decorBuild({ ...raw, paid: 0, ...ghost() }, { count, opsLeft, radiusMetres });
      if (built.error) return built;
      if (built.price > gold) return { error: 'gold' };
      return built;
    },
  };
}
